/*
 * Bill workspace (Web PLAN 5.2). The menu and bill panels intentionally
 * keep server state in TanStack Query: totals, line snapshots and versions
 * are never reconstructed in the browser. Item mutations send the version
 * last rendered by this screen and refresh after every server response.
 */
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Camera,
  MoveRight,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Ban,
  Trash2,
  Utensils,
} from "lucide-react";
import { Banner } from "@/components/banner";
import { ServiceSnapshot } from "@/components/service-snapshot";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { CameraBarcodeScanner } from "@/features/bills/components/camera-barcode-scanner";
import { BillAuditLog } from "@/features/bills/components/bill-audit-log";
import { ProductImage } from "@/components/product-image";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import type {
  Bill,
  BillItem,
  FiscalRecord,
  InvoiceRequest,
  Receipt,
  SendBillResponse,
} from "@/lib/api/types";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useAddBillItem } from "../hooks/use-add-bill-item";
import { useGetBill } from "../hooks/use-get-bill";
import { useListBills } from "../hooks/use-list-bills";
import { useOpenBill } from "../hooks/use-open-bill";
import { useApplyBillDiscount } from "../hooks/use-apply-bill-discount";
import { useRemoveBillDiscount } from "../hooks/use-remove-bill-discount";
import { useRemoveBillItem } from "../hooks/use-remove-bill-item";
import { useBulkRemoveBillItems } from "../hooks/use-bulk-remove-bill-items";
import { useCancelBill } from "../hooks/use-cancel-bill";
import { useCloseBill } from "../hooks/use-close-bill";
import { useMoveBill } from "../hooks/use-move-bill";
import { useRecordBillPayment } from "../hooks/use-record-bill-payment";
import { useVoidBillPayment } from "../hooks/use-void-bill-payment";
import { useSendBill } from "../hooks/use-send-bill";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import { useCreateReceipt } from "@/features/receipts/hooks/use-create-receipt";
import { useListReceiptsForBill } from "@/features/receipts/hooks/use-list-receipts-for-bill";
import { useReprintReceipt } from "@/features/receipts/hooks/use-reprint-receipt";
import { useBuildFiscalDocument } from "@/features/receipts/hooks/use-build-fiscal-document";
import { useRecordFiscalResult } from "@/features/receipts/hooks/use-record-fiscal-result";
import { useCreateInvoiceRequest } from "@/features/invoices/hooks/use-create-invoice-request";
import { useGetInvoiceRequest } from "@/features/invoices/hooks/use-get-invoice-request";
import { useListInvoiceRequests } from "@/features/invoices/hooks/use-list-invoice-requests";
import { useRetryInvoiceRequest } from "@/features/invoices/hooks/use-retry-invoice-request";
import {
  LOCAL_SETTINGS_EVENT,
  readLocalLauncherSettings,
} from "@/features/settings/local-settings";

function itemNote(item: BillItem): string | null {
  const note = item.note as unknown;
  return typeof note === "string" && note.length > 0 ? note : null;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function itemActor(group: BillItemGroup): string | null {
  const actors = new Set(
    group.sourceItems
      .map((item) => optionalString(item.addedByUserName))
      .filter((name): name is string => name !== null),
  );
  return actors.size === 1 ? [...actors][0] : null;
}

interface BillItemGroup {
  key: string;
  sourceItems: BillItem[];
  productId: string | null;
  productName: string;
  unitPriceKurus: number;
  quantity: number;
  lineTotalKurus: number;
  note: string | null;
  imageUrl: string | null;
}

function billItemGroupKey(item: BillItem): string {
  const productId = item.productId as unknown as string | null;
  const note = itemNote(item);
  return `${productId ?? item.productName}|${item.unitPriceKurus}|${note ?? ""}`;
}

function groupBillItems(
  items: BillItem[],
  imageByProductId: Map<string, string | null>,
): BillItemGroup[] {
  const groups = new Map<string, BillItemGroup>();
  for (const item of items) {
    const productId = item.productId as unknown as string | null;
    const note = itemNote(item);
    const key = billItemGroupKey(item);
    const existing = groups.get(key);
    if (existing) {
      existing.sourceItems.push(item);
      existing.quantity += item.quantity;
      existing.lineTotalKurus += item.lineTotalKurus;
      continue;
    }
    groups.set(key, {
      key,
      sourceItems: [item],
      productId,
      productName: item.productName,
      unitPriceKurus: item.unitPriceKurus,
      quantity: item.quantity,
      lineTotalKurus: item.lineTotalKurus,
      note,
      imageUrl: productId ? (imageByProductId.get(productId) ?? null) : null,
    });
  }
  return [...groups.values()];
}

function isVersionConflict(error: unknown): boolean {
  return error instanceof ApiError && error.code === "VERSION_CONFLICT";
}

function isAccessReadOnlyError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "ACCESS_READ_ONLY";
}

function barcodeErrorCode(error: unknown): string | null {
  return error instanceof ApiError ? error.code : null;
}

function numericValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function remainingAmount(bill: Bill): number | null {
  const remaining = numericValue(bill.remainingTotalKurus);
  if (remaining !== null) return remaining;

  // Some older API deployments may omit the derived field. These are still
  // server-returned integer amounts, so this fallback does not invent prices.
  const total = numericValue(bill.totalKurus);
  const paid = numericValue(bill.paidTotalKurus);
  return total !== null && paid !== null ? total - paid : null;
}

function parseKurus(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const amount = Number(`${whole}${fraction.padEnd(2, "0")}`);
  return Number.isSafeInteger(amount) ? amount : null;
}

function parsePercentBasisPoints(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const basisPoints = Number(`${whole}${fraction.padEnd(2, "0")}`);
  return Number.isSafeInteger(basisPoints) && basisPoints > 0
    ? basisPoints
    : null;
}

function paymentMethodLabel(
  method: Bill["payments"][number]["method"],
  translate: (key: "cash" | "card" | "mealVoucher" | "other") => string,
): string {
  if (method === "CASH") return translate("cash");
  if (method === "CARD") return translate("card");
  if (method === "MEAL_VOUCHER") return translate("mealVoucher");
  return translate("other");
}

type BillType = "DINE_IN" | "TAKEAWAY" | "COUNTER";
type BillStatus = "OPEN" | "CLOSED" | "CANCELLED";

function billTypeLabel(
  billType: BillType | undefined,
  translate: (key: "dineIn" | "takeaway" | "counter") => string,
): string {
  if (billType === "TAKEAWAY") return translate("takeaway");
  if (billType === "COUNTER") return translate("counter");
  return translate("dineIn");
}

function billStatusLabel(
  status: BillStatus,
  translate: (key: "statusOpen" | "statusClosed" | "statusCancelled") => string,
): string {
  if (status === "CLOSED") return translate("statusClosed");
  if (status === "CANCELLED") return translate("statusCancelled");
  return translate("statusOpen");
}

function receiptText(
  receipt: Receipt,
  locale: string,
  labels: {
    billSummary: string;
    paymentSlip: string;
    receiptNumber: string;
    date: string;
    itemName: string;
    itemQuantity: string;
    itemUnitPrice: string;
    itemTotal: string;
    subtotal: string;
    discount: string;
    paid: string;
    changeDue: string;
    total: string;
    cash: string;
    card: string;
    mealVoucher: string;
    other: string;
    nonFiscal: string;
  },
): string {
  const snapshot = receipt.snapshot;
  const width = 42;
  const divider = "-".repeat(width);
  const amount = (value: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value / 100);
  const truncate = (value: string, max: number) =>
    value.length > max ? `${value.slice(0, max - 1)}…` : value;
  const row = (label: string, value: string) =>
    `${truncate(label, width - value.length - 1).padEnd(width - value.length)}${value}`;
  const method = (
    value: NonNullable<Receipt["snapshot"]["payments"]>[number]["method"],
  ) => {
    if (value === "CASH") return labels.cash;
    if (value === "CARD") return labels.card;
    if (value === "MEAL_VOUCHER") return labels.mealVoucher;
    return labels.other;
  };
  const line = (item: NonNullable<Receipt["snapshot"]["lines"]>[number]) => {
    const name = truncate(item.productName, 14).padEnd(14);
    const quantity = String(item.quantity).padStart(4);
    const unit = amount(item.unitPriceKurus).padStart(10);
    const total = amount(item.lineTotalKurus).padStart(10);
    return `${name} ${quantity} ${unit} ${total}`;
  };
  const tableHeader = `${labels.itemName.padEnd(14)} ${labels.itemQuantity.padStart(4)} ${labels.itemUnitPrice.padStart(10)} ${labels.itemTotal.padStart(10)}`;
  const kind =
    receipt.kind === "BILL_SUMMARY" ? labels.billSummary : labels.paymentSlip;
  const lines = [
    "=".repeat(width),
    typeof snapshot.legalProfile?.legalName === "string"
      ? snapshot.legalProfile.legalName
      : null,
    row(labels.receiptNumber, String(receipt.receiptNo)),
    row(labels.date, new Date(snapshot.printedAt).toLocaleString(locale)),
    row(kind, snapshot.currency),
    divider,
    tableHeader,
    divider,
    ...(snapshot.lines ?? []).map(line),
    divider,
    row(labels.subtotal, amount(snapshot.subtotalKurus)),
    row(labels.discount, `-${amount(snapshot.discountTotalKurus)}`),
    row(labels.paid, amount(snapshot.paidTotalKurus)),
    ...(snapshot.changeDueKurus > 0
      ? [row(labels.changeDue, amount(snapshot.changeDueKurus))]
      : []),
    "=".repeat(width),
    row(labels.total, amount(snapshot.totalKurus)),
    divider,
    ...(snapshot.payments ?? [])
      .filter((payment) => payment.voidedAt === null)
      .map((payment) =>
        row(method(payment.method), amount(payment.amountKurus)),
      ),
    "=".repeat(width),
    labels.nonFiscal,
    "=".repeat(width),
  ].filter((line): line is string => Boolean(line));
  return lines.join("\n");
}

function BillReceiptPanel({
  billId,
  businessId,
  billType,
  kind,
  canPrint,
  showReceiptActions,
}: {
  billId: string;
  businessId: string | null;
  billType?: BillType;
  kind: "BILL_SUMMARY" | "PAYMENT_SLIP";
  canPrint: boolean;
  showReceiptActions: boolean;
}) {
  const t = useTranslations("BillsPage");
  const locale = useLocale();
  const receipts = useListReceiptsForBill({
    businessId,
    billId,
    columns: 42,
  });
  const createReceipt = useCreateReceipt({ businessId });
  const reprintReceipt = useReprintReceipt({ businessId });
  const [printReceipt, setPrintReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    if (!printReceipt) return;
    window.print();
  }, [printReceipt]);

  const handlePrint = async () => {
    const created = await createReceipt.mutateAsync({
      billId,
      kind,
    });
    const refreshed = await receipts.refetch();
    setPrintReceipt(refreshed.data?.data[0] ?? created);
  };

  const handleReprint = async (receiptId: string) => {
    const reprinted = await reprintReceipt.mutateAsync({ receiptId });
    setPrintReceipt(reprinted);
  };

  return (
    <section className="receipt-print-surface rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            {t(kind === "BILL_SUMMARY" ? "summaryEyebrow" : "receiptEyebrow")}
          </p>
          <h2 className="mt-2 text-xl font-semibold">
            {t(kind === "BILL_SUMMARY" ? "summaryTitle" : "receiptTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(kind === "BILL_SUMMARY" ? "summaryBody" : "receiptBody")}
          </p>
          <span className="mt-3 inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
            {billTypeLabel(billType, (key) => t(key))}
          </span>
        </div>
        {canPrint && showReceiptActions && (
          <Button
            type="button"
            size="lg"
            onClick={() => void handlePrint()}
            disabled={createReceipt.isPending || receipts.isFetching}
          >
            {createReceipt.isPending ? t("printing") : t("printReceipt")}
          </Button>
        )}
      </div>
      {receipts.data?.data.map((receipt) => (
        <div
          key={receipt.id}
          className="mt-4 flex flex-col gap-3 rounded-2xl border bg-background p-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div>
            <p className="font-semibold">
              {t("receiptNumber", { number: receipt.receiptNo })}
            </p>
            <p className="text-sm text-muted-foreground">
              {receipt.printCount > 1 ? t("receiptCopy") : t("receiptOriginal")}
            </p>
          </div>
          {canPrint && showReceiptActions && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleReprint(receipt.id)}
              disabled={reprintReceipt.isPending}
            >
              {t("reprintReceipt")}
            </Button>
          )}
        </div>
      ))}
      {receipts.data?.data.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">{t("noReceipts")}</p>
      )}
      {printReceipt && (
        <pre className="receipt-print-text" aria-hidden="true">
          {receiptText(printReceipt, locale, {
            billSummary: t("summaryTitle"),
            paymentSlip: t("receiptTitle"),
            receiptNumber: t("receiptNumberLabel"),
            date: t("receiptDate"),
            itemName: t("receiptItemName"),
            itemQuantity: t("receiptItemQuantity"),
            itemUnitPrice: t("receiptItemUnitPrice"),
            itemTotal: t("receiptItemTotal"),
            subtotal: t("receiptSubtotal"),
            discount: t("receiptDiscount"),
            paid: t("receiptPaid"),
            changeDue: t("receiptChangeDue"),
            total: t("receiptTotal"),
            cash: t("cash"),
            card: t("card"),
            mealVoucher: t("mealVoucher"),
            other: t("other"),
            nonFiscal: t("receiptNonFiscal"),
          })}
        </pre>
      )}
    </section>
  );
}

function KitchenTicketPanel({
  bill,
  businessId,
  canSend,
}: {
  bill: Bill;
  businessId: string | null;
  canSend: boolean;
}) {
  const t = useTranslations("BillsPage");
  const sendBill = useSendBill({ businessId });
  const [ticket, setTicket] = useState<SendBillResponse | null>(null);

  useEffect(() => {
    if (!ticket) return;
    window.print();
  }, [ticket]);

  const handleSend = async () => {
    const response = await sendBill.mutateAsync({
      billId: bill.id,
      version: bill.version,
    });
    if (response.stations.length > 0) setTicket(response);
  };

  return (
    <section className="receipt-print-surface rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            {t("kitchenTicketEyebrow")}
          </p>
          <h2 className="mt-2 text-xl font-semibold">
            {t("kitchenTicketTitle")}
          </h2>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            {t("kitchenTicketBody")}
          </p>
        </div>
        {canSend && (
          <Button
            type="button"
            size="lg"
            onClick={() => void handleSend()}
            disabled={sendBill.isPending}
          >
            {sendBill.isPending
              ? t("sendingKitchenTicket")
              : t("sendKitchenTicket")}
          </Button>
        )}
      </div>
      {ticket && (
        <div className="mt-4 grid gap-3">
          {ticket.stations.map((station) => (
            <div
              key={station.station}
              className="rounded-2xl border bg-background p-4"
            >
              <h3 className="font-semibold">
                {t(
                  station.station === "KITCHEN"
                    ? "kitchenStation"
                    : "barStation",
                )}
              </h3>
              <ul className="mt-2 grid gap-2 text-sm">
                {station.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span>{item.productName}</span>
                    <span className="font-semibold">×{item.quantity}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {sendBill.isSuccess && ticket === null && (
        <p className="mt-4 text-sm text-muted-foreground">
          {t("noKitchenItems")}
        </p>
      )}
    </section>
  );
}

function FiscalRecordsPanel({
  bill,
  businessId,
  canManage,
  onRefresh,
}: {
  bill: Bill;
  businessId: string | null;
  canManage: boolean;
  onRefresh: () => Promise<unknown>;
}) {
  const t = useTranslations("BillsPage");
  const buildFiscalDocument = useBuildFiscalDocument({ businessId });
  const recordFiscalResult = useRecordFiscalResult({ businessId });
  const [status, setStatus] = useState<"OK" | "FAILED">("OK");
  const [vendorKey, setVendorKey] = useState("");
  const [deviceSerial, setDeviceSerial] = useState("");
  const [fiscalReceiptNo, setFiscalReceiptNo] = useState("");
  const [zNo, setZNo] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [issuedAt, setIssuedAt] = useState(() =>
    new Date().toISOString().slice(0, 16),
  );
  const [validationError, setValidationError] = useState(false);
  const [deviceUnavailable, setDeviceUnavailable] = useState(false);
  const records = bill.fiscalRecords ?? [];

  const handleBuildFiscalDocument = async () => {
    setDeviceUnavailable(false);
    try {
      await buildFiscalDocument.mutateAsync({ billId: bill.id });
    } catch (error) {
      if (error instanceof ApiError && error.code === "FEATURE_DISABLED") {
        setDeviceUnavailable(true);
      }
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const commonValid =
      vendorKey.trim().length > 0 &&
      deviceSerial.trim().length > 0 &&
      issuedAt.length > 0;
    const statusValid =
      status === "OK"
        ? fiscalReceiptNo.trim().length > 0 && zNo.trim().length > 0
        : errorCode.trim().length > 0;
    if (!commonValid || !statusValid) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    await recordFiscalResult.mutateAsync({
      billId: bill.id,
      vendorKey: vendorKey.trim(),
      deviceSerial: deviceSerial.trim(),
      status,
      issuedAt: new Date(issuedAt).toISOString(),
      fiscalReceiptNo: status === "OK" ? fiscalReceiptNo.trim() : null,
      zNo: status === "OK" ? zNo.trim() : null,
      errorCode: status === "FAILED" ? errorCode.trim() : null,
      errorMessage: status === "FAILED" ? errorMessage.trim() || null : null,
    });
    await onRefresh();
    setErrorCode("");
    setErrorMessage("");
  };

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            {t("fiscalEyebrow")}
          </p>
          <h2 className="mt-2 text-xl font-semibold">{t("fiscalTitle")}</h2>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            {t("fiscalBody")}
          </p>
        </div>
        {canManage && (
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleBuildFiscalDocument()}
            disabled={buildFiscalDocument.isPending}
          >
            {buildFiscalDocument.isPending
              ? t("fiscalChecking")
              : t("fiscalCheckDevice")}
          </Button>
        )}
      </div>

      {deviceUnavailable && (
        <div className="mt-4 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
          <p className="font-semibold">{t("fiscalDeviceUnavailable")}</p>
          <p className="mt-1 text-muted-foreground">
            {t("fiscalDeviceUnavailableBody")}
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3">
        {records.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
            {t("fiscalNoRecords")}
          </p>
        ) : (
          records.map((record) => (
            <FiscalRecordRow key={record.id} record={record} />
          ))
        )}
      </div>

      {canManage && (
        <form
          className="mt-5 grid gap-3 border-t pt-5"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <h3 className="font-semibold">{t("fiscalRecordTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium">{t("fiscalVendor")}</span>
              <input
                value={vendorKey}
                onChange={(event) => setVendorKey(event.target.value)}
                maxLength={64}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium">
                {t("fiscalDeviceSerial")}
              </span>
              <input
                value={deviceSerial}
                onChange={(event) => setDeviceSerial(event.target.value)}
                maxLength={64}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium">{t("fiscalStatus")}</span>
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as "OK" | "FAILED")
                }
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              >
                <option value="OK">{t("fiscalStatusOk")}</option>
                <option value="FAILED">{t("fiscalStatusFailed")}</option>
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">{t("fiscalIssuedAt")}</span>
              <input
                type="datetime-local"
                value={issuedAt}
                onChange={(event) => setIssuedAt(event.target.value)}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              />
            </label>
            {status === "OK" ? (
              <>
                <label className="block">
                  <span className="text-sm font-medium">
                    {t("fiscalReceiptNo")}
                  </span>
                  <input
                    value={fiscalReceiptNo}
                    onChange={(event) => setFiscalReceiptNo(event.target.value)}
                    maxLength={64}
                    className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium">{t("fiscalZNo")}</span>
                  <input
                    value={zNo}
                    onChange={(event) => setZNo(event.target.value)}
                    maxLength={64}
                    className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="block">
                  <span className="text-sm font-medium">
                    {t("fiscalErrorCode")}
                  </span>
                  <input
                    value={errorCode}
                    onChange={(event) => setErrorCode(event.target.value)}
                    maxLength={64}
                    className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-sm font-medium">
                    {t("fiscalErrorMessage")}
                  </span>
                  <input
                    value={errorMessage}
                    onChange={(event) => setErrorMessage(event.target.value)}
                    maxLength={250}
                    className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
                  />
                </label>
              </>
            )}
          </div>
          {validationError && (
            <p className="text-sm text-destructive">
              {t("fiscalValidationError")}
            </p>
          )}
          {recordFiscalResult.isError && (
            <p className="text-sm text-destructive">{t("fiscalRecordError")}</p>
          )}
          <Button
            type="submit"
            size="lg"
            disabled={recordFiscalResult.isPending}
          >
            {recordFiscalResult.isPending
              ? t("fiscalRecording")
              : t("fiscalRecordAction")}
          </Button>
        </form>
      )}
    </section>
  );
}

function FiscalRecordRow({ record }: { record: FiscalRecord }) {
  const t = useTranslations("BillsPage");
  const displayOptional = (value: unknown) =>
    typeof value === "string" && value.length > 0 ? value : "—";
  return (
    <div className="rounded-2xl border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">
          {record.status === "OK"
            ? t("fiscalStatusOk")
            : t("fiscalStatusFailed")}
        </p>
        <time
          className="text-sm text-muted-foreground"
          dateTime={record.issuedAt}
        >
          {new Date(record.issuedAt).toLocaleString()}
        </time>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("fiscalDeviceSummary", {
          vendor: record.vendorKey,
          serial: record.deviceSerial,
        })}
      </p>
      <p className="mt-1 text-sm">
        {record.status === "OK"
          ? t("fiscalNumbers", {
              receipt: displayOptional(record.fiscalReceiptNo),
              z: displayOptional(record.zNo),
            })
          : t("fiscalFailure", {
              code: displayOptional(record.errorCode),
              message: displayOptional(record.errorMessage),
            })}
      </p>
    </div>
  );
}

function invoiceStatusLabel(
  status: InvoiceRequest["status"],
  translate: (key: "queued" | "sent" | "accepted" | "failed") => string,
): string {
  if (status === "QUEUED") return translate("queued");
  if (status === "SENT") return translate("sent");
  if (status === "ACCEPTED") return translate("accepted");
  return translate("failed");
}

function InvoicePanel({
  billId,
  businessId,
  canManage,
  onRefresh,
}: {
  billId: string;
  businessId: string | null;
  canManage: boolean;
  onRefresh: () => Promise<unknown>;
}) {
  const t = useTranslations("BillsPage");
  const invoiceRequests = useListInvoiceRequests({ businessId, billId });
  const createInvoice = useCreateInvoiceRequest({ businessId });
  const retryInvoice = useRetryInvoiceRequest({ businessId });
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    null,
  );
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [validationError, setValidationError] = useState(false);
  const [providerUnavailable, setProviderUnavailable] = useState(false);
  const selectedInvoice = useGetInvoiceRequest({
    businessId,
    billId,
    invoiceId: selectedInvoiceId ?? undefined,
  });
  const requests = invoiceRequests.data?.data ?? [];
  const detail =
    selectedInvoice.data ??
    requests.find((item) => item.id === selectedInvoiceId);

  const invoiceError = (error: unknown): string => {
    if (error instanceof ApiError && error.code === "FEATURE_DISABLED") {
      return t("invoiceProviderUnavailable");
    }
    if (
      error instanceof ApiError &&
      error.code === "INVOICE_REQUEST_ALREADY_EXISTS"
    ) {
      return t("invoiceAlreadyExists");
    }
    if (error instanceof ApiError && error.code === "INVOICE_NOT_RETRYABLE") {
      return t("invoiceNotRetryable");
    }
    if (error instanceof ApiError && error.code === "BILL_NOT_CLOSED") {
      return t("invoiceBillNotClosed");
    }
    return t("invoiceError");
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (buyerName.trim().length === 0) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    setProviderUnavailable(false);
    try {
      const created = await createInvoice.mutateAsync({
        billId,
        body: {
          buyer: {
            name: buyerName.trim(),
            email: buyerEmail.trim() || undefined,
            address: buyerAddress.trim() || undefined,
          },
          documentType: "E_ARCHIVE",
        },
      });
      setBuyerName("");
      setBuyerEmail("");
      setBuyerAddress("");
      setSelectedInvoiceId(created.id);
      await onRefresh();
    } catch (error) {
      if (error instanceof ApiError && error.code === "FEATURE_DISABLED") {
        setProviderUnavailable(true);
      }
      // The localized mutation error below is rendered from the mutation state.
    }
  };

  const handleRetry = async (invoiceId: string) => {
    setProviderUnavailable(false);
    try {
      await retryInvoice.mutateAsync({ billId, invoiceId });
      await onRefresh();
    } catch (error) {
      if (error instanceof ApiError && error.code === "FEATURE_DISABLED") {
        setProviderUnavailable(true);
      }
      // The localized mutation error below is rendered from the mutation state.
    }
  };

  const mutationError = createInvoice.error ?? retryInvoice.error;

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
          {t("invoiceEyebrow")}
        </p>
        <h2 className="mt-2 text-xl font-semibold">{t("invoiceTitle")}</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">
          {t("invoiceBody")}
        </p>
      </div>

      {providerUnavailable && (
        <div className="mt-4 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
          <p className="font-semibold">{t("invoiceProviderUnavailable")}</p>
          <p className="mt-1 text-muted-foreground">
            {t("invoiceProviderUnavailableBody")}
          </p>
        </div>
      )}

      {mutationError && !providerUnavailable && (
        <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {invoiceError(mutationError)}
        </p>
      )}

      <div className="mt-4 grid gap-3">
        {requests.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
            {t("invoiceNoRequests")}
          </p>
        ) : (
          requests.map((request) => (
            <button
              key={request.id}
              type="button"
              onClick={() => setSelectedInvoiceId(request.id)}
              className={`min-h-16 rounded-2xl border p-4 text-left transition-colors ${selectedInvoiceId === request.id ? "border-primary bg-primary/10" : "bg-background hover:bg-muted"}`}
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {invoiceStatusLabel(request.status, (key) =>
                    t(`invoiceStatus.${key}`),
                  )}
                </span>
                <span className="text-sm text-muted-foreground">
                  {new Date(request.updatedAt).toLocaleString()}
                </span>
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {request.buyer.name} ·{" "}
                {t("invoiceAttempts", { count: request.attempts })}
              </span>
            </button>
          ))
        )}
      </div>

      {detail && (
        <div className="mt-4 rounded-2xl border bg-background p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">{t("invoiceDetail")}</h3>
            {canManage && detail.status === "FAILED" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleRetry(detail.id)}
                disabled={retryInvoice.isPending}
              >
                {retryInvoice.isPending
                  ? t("invoiceRetrying")
                  : t("invoiceRetry")}
              </Button>
            )}
          </div>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">{t("invoiceBuyer")}</dt>
              <dd>{detail.buyer.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("invoiceDocumentType")}
              </dt>
              <dd>{detail.documentType}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("invoiceProviderReference")}
              </dt>
              <dd>
                {typeof detail.providerReference === "string"
                  ? detail.providerReference
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("invoiceErrorDetail")}
              </dt>
              <dd>
                {typeof detail.errorMessage === "string"
                  ? detail.errorMessage
                  : "—"}
              </dd>
            </div>
          </dl>
          {typeof detail.documentUrl === "string" && (
            <a
              className="mt-3 inline-flex min-h-11 items-center text-primary underline"
              href={detail.documentUrl}
              target="_blank"
              rel="noreferrer"
            >
              {t("invoiceOpenDocument")}
            </a>
          )}
        </div>
      )}

      {canManage && (
        <form
          className="mt-5 grid gap-3 border-t pt-5"
          onSubmit={(event) => void handleCreate(event)}
        >
          <h3 className="font-semibold">{t("invoiceRequestTitle")}</h3>
          <label className="block">
            <span className="text-sm font-medium">{t("invoiceBuyerName")}</span>
            <input
              value={buyerName}
              onChange={(event) => setBuyerName(event.target.value)}
              maxLength={200}
              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium">
                {t("invoiceBuyerEmail")}
              </span>
              <input
                type="email"
                value={buyerEmail}
                onChange={(event) => setBuyerEmail(event.target.value)}
                maxLength={254}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium">
                {t("invoiceBuyerAddress")}
              </span>
              <input
                value={buyerAddress}
                onChange={(event) => setBuyerAddress(event.target.value)}
                maxLength={500}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              />
            </label>
          </div>
          {validationError && (
            <p className="text-sm text-destructive">
              {t("invoiceValidationError")}
            </p>
          )}
          <Button type="submit" size="lg" disabled={createInvoice.isPending}>
            {createInvoice.isPending
              ? t("invoiceSubmitting")
              : t("invoiceRequestAction")}
          </Button>
        </form>
      )}
    </section>
  );
}

export function BillsPageContent() {
  const t = useTranslations("BillsPage");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const [statusFilter, setStatusFilter] = useState<BillStatus | "ALL">("OPEN");
  const [billTypeFilter, setBillTypeFilter] = useState<BillType | "ALL">("ALL");
  const [fiscalFilter, setFiscalFilter] = useState<"ALL" | "missing">("ALL");
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountKind, setDiscountKind] = useState<"PERCENT" | "FIXED">(
    "PERCENT",
  );
  const [discountValue, setDiscountValue] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [discountItemId, setDiscountItemId] = useState("");
  const [billCursor, setBillCursor] = useState<string | undefined>(undefined);
  const [loadedBills, setLoadedBills] = useState<Bill[]>([]);
  const bills = useListBills({
    businessId,
    enabled: signedIn && Boolean(businessId),
    status: statusFilter === "ALL" ? undefined : statusFilter,
    billType: billTypeFilter === "ALL" ? undefined : billTypeFilter,
    fiscal: fiscalFilter === "ALL" ? undefined : fiscalFilter,
    limit: 100,
    cursor: billCursor,
  });
  const products = useListProducts({
    businessId,
    enabled: signedIn && Boolean(businessId),
    isActive: true,
    limit: 100,
  });
  const tables = useListTables({
    businessId,
    enabled: signedIn && Boolean(businessId),
    isActive: true,
    limit: 100,
  });
  useEffect(() => {
    if (!bills.data) return;
    // Cursor pages arrive from the server; this state keeps already loaded pages visible.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadedBills((current) => {
      if (!billCursor) {
        const samePage =
          current.length === bills.data.data.length &&
          current.every(
            (bill, index) =>
              bill.id === bills.data?.data[index]?.id &&
              bill.version === bills.data?.data[index]?.version,
          );
        return samePage ? current : bills.data.data;
      }
      const known = new Set(current.map((bill) => bill.id));
      const newBills = bills.data.data.filter((bill) => !known.has(bill.id));
      return newBills.length === 0 ? current : [...current, ...newBills];
    });
  }, [billCursor, bills.data]);

  const billRows = loadedBills;
  const requestedBillId = searchParams.get("billId");
  const selectedBillId = billRows.some((bill) => bill.id === requestedBillId)
    ? requestedBillId
    : (billRows[0]?.id ?? null);
  const selectedBill = useGetBill(selectedBillId, {
    businessId,
    enabled: signedIn && Boolean(businessId && selectedBillId),
  });
  const addItem = useAddBillItem({ businessId });
  const removeItem = useRemoveBillItem({ businessId });
  const bulkRemoveItems = useBulkRemoveBillItems({ businessId });
  const recordPayment = useRecordBillPayment({ businessId });
  const voidPayment = useVoidBillPayment({ businessId });
  const closeBill = useCloseBill({ businessId });
  const cancelBill = useCancelBill({ businessId });
  const moveBill = useMoveBill({ businessId });
  const [search, setSearch] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [cameraScannerOpen, setCameraScannerOpen] = useState(false);
  const [lineNote, setLineNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER"
  >("CASH");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [voidPaymentId, setVoidPaymentId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [moveTargetId, setMoveTargetId] = useState("");
  const [newOrderTableId, setNewOrderTableId] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [newOrderDialogOpen, setNewOrderDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [itemActionKey, setItemActionKey] = useState<string | null>(null);
  const [closedBill, setClosedBill] = useState<Bill | null>(null);
  const [showReceiptActions, setShowReceiptActions] = useState(true);
  const [discountsEnabled, setDiscountsEnabled] = useState(true);
  const [barcodeEnabled, setBarcodeEnabled] = useState(true);
  const [fiscalDocumentsEnabled, setFiscalDocumentsEnabled] = useState(false);
  const openBill = useOpenBill({ businessId });
  const applyDiscount = useApplyBillDiscount({ businessId });
  const removeDiscount = useRemoveBillDiscount({ businessId });

  useEffect(() => {
    const applyLocalSettings = () => {
      const settings = readLocalLauncherSettings();
      setShowReceiptActions(settings.receiptActions);
      setDiscountsEnabled(settings.discounts);
      setBarcodeEnabled(settings.barcodeEnabled);
      setFiscalDocumentsEnabled(settings.fiscalDocuments);
    };
    const frame = window.requestAnimationFrame(applyLocalSettings);
    window.addEventListener(LOCAL_SETTINGS_EVENT, applyLocalSettings);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener(LOCAL_SETTINGS_EVENT, applyLocalSettings);
    };
  }, []);

  const tableNameById = useMemo(
    () =>
      new Map((tables.data?.data ?? []).map((table) => [table.id, table.name])),
    [tables.data?.data],
  );

  const visibleProducts = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase(locale);
    return (products.data?.data ?? []).filter((product) =>
      normalized.length === 0
        ? true
        : product.name.toLocaleLowerCase(locale).includes(normalized),
    );
  }, [locale, products.data?.data, search]);

  const productImageById = useMemo(
    () =>
      new Map(
        (products.data?.data ?? []).map((product) => [
          product.id,
          typeof product.imageUrl === "string" ? product.imageUrl : null,
        ]),
      ),
    [products.data?.data],
  );

  const formatMoney = (amountKurus: number, currency: string) =>
    numericValue(amountKurus) === null
      ? t("amountUnavailable")
      : new Intl.NumberFormat(locale, { style: "currency", currency }).format(
          amountKurus / 100,
        );

  const selectBill = (billId: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("billId", billId);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    setActionError(null);
  };

  const resetBillHistory = () => {
    setBillCursor(undefined);
    setLoadedBills([]);
  };

  const handleOpenQuickBill = async (billType: "COUNTER" | "TAKEAWAY") => {
    if (openBill.isPending) return;
    setActionError(null);
    try {
      const created = await openBill.mutateAsync({ billType });
      selectBill(created.id);
      setStatusFilter("OPEN");
      setBillTypeFilter(billType);
      setFiscalFilter("ALL");
    } catch (error) {
      setActionError(
        error instanceof ApiError && error.code === "ACCESS_READ_ONLY"
          ? t("writeDenied")
          : t("openBillError"),
      );
    }
  };

  const handleOpenDineInBill = async () => {
    if (!newOrderTableId || openBill.isPending) return;
    setActionError(null);
    try {
      const created = await openBill.mutateAsync({
        billType: "DINE_IN",
        tableId: newOrderTableId,
      });
      selectBill(created.id);
      setStatusFilter("OPEN");
      setBillTypeFilter("DINE_IN");
      setFiscalFilter("ALL");
      setNewOrderTableId("");
      setNewOrderDialogOpen(false);
    } catch (error) {
      setActionError(
        error instanceof ApiError && error.code === "ACCESS_READ_ONLY"
          ? t("writeDenied")
          : t("openBillError"),
      );
    }
  };

  const handleAddItem = async (
    productId: string,
    noteOverride?: string | null,
  ) => {
    const bill = selectedBill.data;
    if (!bill || addItem.isPending) return;
    setActionError(null);
    try {
      await addItem.mutateAsync({
        billId: bill.id,
        productId,
        quantity: 1,
        note:
          noteOverride === undefined
            ? lineNote.trim() || undefined
            : noteOverride || undefined,
        version: bill.version,
      });
      setLineNote("");
    } catch (error) {
      if (isVersionConflict(error)) {
        await selectedBill.refetch();
        setActionError(t("versionConflict"));
      } else if (isAccessReadOnlyError(error)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("addError"));
      }
    }
  };

  const handleApplyDiscount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bill || applyDiscount.isPending) return;
    const reason = discountReason.trim();
    if (reason.length < 1 || reason.length > 500) {
      setActionError(t("discountReasonError"));
      return;
    }
    const value =
      discountKind === "PERCENT"
        ? parsePercentBasisPoints(discountValue)
        : parseKurus(discountValue);
    if (value === null || value < 1) {
      setActionError(
        discountKind === "PERCENT"
          ? t("discountPercentError")
          : t("discountAmountError"),
      );
      return;
    }
    setActionError(null);
    try {
      await applyDiscount.mutateAsync({
        billId: bill.id,
        ...(discountItemId ? { billItemId: discountItemId } : {}),
        ...(discountKind === "PERCENT"
          ? { percentBasisPoints: value }
          : { amountKurus: value }),
        reason,
        version: bill.version,
      });
      setDiscountOpen(false);
      setDiscountValue("");
      setDiscountReason("");
      setDiscountItemId("");
    } catch (error) {
      if (isVersionConflict(error)) await refreshAfterConflict();
      else if (isAccessReadOnlyError(error)) setActionError(t("writeDenied"));
      else if (
        error instanceof ApiError &&
        error.code === "DISCOUNT_LIMIT_EXCEEDED"
      )
        setActionError(t("discountLimitError"));
      else if (
        error instanceof ApiError &&
        error.code === "DISCOUNT_NOT_ALLOWED"
      )
        setActionError(t("discountNotAllowedError"));
      else setActionError(t("discountError"));
    }
  };

  const handleRemoveDiscount = async (discountId: string) => {
    if (!bill || removeDiscount.isPending) return;
    setActionError(null);
    try {
      await removeDiscount.mutateAsync({
        billId: bill.id,
        discountId,
        version: bill.version,
      });
    } catch (error) {
      if (isVersionConflict(error)) await refreshAfterConflict();
      else if (isAccessReadOnlyError(error)) setActionError(t("writeDenied"));
      else setActionError(t("discountRemoveError"));
    }
  };

  const addBarcode = async (barcodeValue: string) => {
    const bill = selectedBill.data;
    const barcode = barcodeValue.trim();
    if (!bill || addItem.isPending) return;
    if (!barcode) {
      setActionError(t("barcodeRequired"));
      return;
    }
    setActionError(null);
    try {
      await addItem.mutateAsync({
        billId: bill.id,
        barcode,
        quantity: 1,
        note: lineNote.trim() || undefined,
        version: bill.version,
      });
      setBarcodeInput("");
      setLineNote("");
    } catch (error) {
      const code = barcodeErrorCode(error);
      if (isVersionConflict(error)) {
        await selectedBill.refetch();
        setActionError(t("versionConflict"));
      } else if (isAccessReadOnlyError(error)) {
        setActionError(t("writeDenied"));
      } else if (code === "PRODUCT_INACTIVE") {
        setActionError(t("barcodeInactive"));
      } else if (code === "NOT_FOUND") {
        setActionError(t("barcodeNotFound"));
      } else {
        setActionError(t("barcodeError"));
      }
    }
  };

  const handleAddBarcode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await addBarcode(barcodeInput);
  };

  const handleRemoveItem = async (itemId: string) => {
    const bill = selectedBill.data;
    if (!bill || removeItem.isPending) return;
    setActionError(null);
    try {
      await removeItem.mutateAsync({
        billId: bill.id,
        itemId,
        version: bill.version,
      });
    } catch (error) {
      if (isVersionConflict(error)) {
        await selectedBill.refetch();
        setActionError(t("versionConflict"));
      } else if (isAccessReadOnlyError(error)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("removeError"));
      }
    }
  };

  const handleRemoveGroup = async (group: BillItemGroup) => {
    const currentBill = selectedBill.data;
    if (!currentBill || bulkRemoveItems.isPending) return;
    setActionError(null);
    try {
      await bulkRemoveItems.mutateAsync({
        billId: currentBill.id,
        itemIds: group.sourceItems.map((item) => item.id),
        version: currentBill.version,
      });
    } catch (error) {
      if (isVersionConflict(error)) {
        await selectedBill.refetch();
        setActionError(t("versionConflict"));
      } else if (isAccessReadOnlyError(error)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("removeError"));
      }
    }
  };

  const handleIncreaseGroup = async (group: BillItemGroup) => {
    if (!group.productId || itemActionKey) return;
    setItemActionKey(group.key);
    try {
      await handleAddItem(group.productId, group.note);
    } finally {
      setItemActionKey(null);
    }
  };

  const handleDecreaseGroup = async (group: BillItemGroup) => {
    if (itemActionKey) return;
    const removableItem = [...group.sourceItems]
      .reverse()
      .find((item) => item.quantity === 1);
    if (!removableItem) return;
    setItemActionKey(group.key);
    try {
      await handleRemoveItem(removableItem.id);
    } finally {
      setItemActionKey(null);
    }
  };

  const handleTrashGroup = async (group: BillItemGroup) => {
    if (itemActionKey) return;
    setItemActionKey(group.key);
    try {
      await handleRemoveGroup(group);
    } finally {
      setItemActionKey(null);
    }
  };

  const refreshAfterConflict = async () => {
    await selectedBill.refetch();
    setActionError(t("versionConflict"));
  };

  const handlePayment = async () => {
    const bill = selectedBill.data;
    if (!bill) return;
    const amountKurus = parseKurus(paymentAmount);
    if (amountKurus === null || amountKurus <= 0) {
      setActionError(t("paymentAmountError"));
      return;
    }
    setActionError(null);
    try {
      await recordPayment.mutateAsync({
        billId: bill.id,
        method: paymentMethod,
        amountKurus,
        ...(paymentMethod === "CASH"
          ? { cashSettlement: "KEEP_AS_CREDIT" as const }
          : {}),
        version: bill.version,
      });
      setPaymentAmount("");
    } catch (error) {
      if (isVersionConflict(error)) await refreshAfterConflict();
      else if (isAccessReadOnlyError(error)) setActionError(t("writeDenied"));
      else if (
        error instanceof ApiError &&
        error.code === "PAYMENT_EXCEEDS_REMAINING"
      )
        setActionError(t("paymentExceedsRemaining"));
      else setActionError(t("paymentError"));
    }
  };

  const handleVoidPayment = async () => {
    const bill = selectedBill.data;
    const reason = voidReason.trim();
    if (!bill || !voidPaymentId) return;
    if (reason.length < 1 || reason.length > 500) {
      setActionError(t("voidReasonError"));
      return;
    }
    setActionError(null);
    try {
      await voidPayment.mutateAsync({
        billId: bill.id,
        paymentId: voidPaymentId,
        reason,
        version: bill.version,
      });
      setVoidPaymentId(null);
      setVoidReason("");
    } catch (error) {
      if (isVersionConflict(error)) await refreshAfterConflict();
      else if (isAccessReadOnlyError(error)) setActionError(t("writeDenied"));
      else setActionError(t("voidPaymentError"));
    }
  };

  const handleClose = async () => {
    const bill = selectedBill.data;
    if (!bill) return;
    const remaining = remainingAmount(bill);
    if (remaining === null || remaining > 0) {
      setActionError(t("closeNotReady"));
      return;
    }
    setActionError(null);
    try {
      const closed = await closeBill.mutateAsync({
        billId: bill.id,
        ...(bill.payments.length === 0 &&
        (paymentMethod === "CASH" || paymentMethod === "CARD")
          ? { paymentMethod }
          : {}),
        version: bill.version,
      });
      setClosedBill(closed);
    } catch (error) {
      if (isVersionConflict(error)) await refreshAfterConflict();
      else if (isAccessReadOnlyError(error)) setActionError(t("writeDenied"));
      else setActionError(t("closeError"));
    }
  };

  const handleMove = async () => {
    const bill = selectedBill.data;
    if (!bill || !moveTargetId) return;
    setActionError(null);
    try {
      await moveBill.mutateAsync({
        billId: bill.id,
        tableId: moveTargetId,
        version: bill.version,
      });
      setMoveTargetId("");
      setMoveDialogOpen(false);
    } catch (error) {
      if (isVersionConflict(error)) await refreshAfterConflict();
      else if (isAccessReadOnlyError(error)) setActionError(t("writeDenied"));
      else setActionError(t("moveError"));
    }
  };

  const handleCancel = async () => {
    const bill = selectedBill.data;
    const reason = cancelReason.trim();
    if (!bill) return;
    if (reason.length < 1 || reason.length > 500) {
      setActionError(t("cancelReasonError"));
      return;
    }
    setActionError(null);
    try {
      await cancelBill.mutateAsync({
        billId: bill.id,
        reason,
        version: bill.version,
      });
      setCancelReason("");
      setCancelDialogOpen(false);
    } catch (error) {
      if (isVersionConflict(error)) await refreshAfterConflict();
      else if (isAccessReadOnlyError(error)) setActionError(t("writeDenied"));
      else setActionError(t("cancelError"));
    }
  };

  const loading =
    !signedIn ||
    me.isLoading ||
    bills.isLoading ||
    products.isLoading ||
    tables.isLoading;
  const bill = selectedBill.data;
  const discounts = bill?.discounts ?? [];
  const groupedBillItems = groupBillItems(bill?.items ?? [], productImageById);

  if (loading) {
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
  }

  if (me.isError || bills.isError || products.isError || tables.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const unappliedPaymentKurus = bill
    ? numericValue(bill.unappliedPaymentKurus)
    : null;
  const paidTotalKurus = bill ? numericValue(bill.paidTotalKurus) : null;
  const changeDueKurus = bill ? numericValue(bill.changeDueKurus) : null;
  const canManageBill =
    (me.data?.userRole === "OWNER" || me.data?.userRole === "CASHIER") &&
    me.data?.businessStatus === "ACTIVE";
  const canSendKitchenTicket =
    (me.data?.userRole === "OWNER" ||
      me.data?.userRole === "CASHIER" ||
      me.data?.userRole === "WAITER") &&
    me.data?.businessStatus === "ACTIVE";
  const canReadAuditLog =
    (me.data?.userRole === "OWNER" ||
      me.data?.userRole === "CASHIER" ||
      me.data?.userRole === "WAITER") &&
    me.data?.businessStatus === "ACTIVE";
  const billIsOpen = bill?.status === "OPEN";
  const itemControlsBusy =
    Boolean(itemActionKey) ||
    addItem.isPending ||
    removeItem.isPending ||
    bulkRemoveItems.isPending;
  const freeTables = (tables.data?.data ?? []).filter(
    (table) =>
      table.isActive &&
      table.id !== (bill?.tableId as string | null) &&
      !billRows.some(
        (openBill) => (openBill.tableId as string | null) === table.id,
      ),
  );

  return (
    <main className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-7">
      <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 break-words text-3xl font-semibold sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("body")}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex items-center gap-2 rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
            <ShoppingBag aria-hidden="true" className="size-5 text-primary" />
            <span>{t("openBills", { count: billRows.length })}</span>
          </div>
          {canManageBill && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                size="lg"
                onClick={() => void handleOpenQuickBill("COUNTER")}
                disabled={openBill.isPending}
              >
                {t("newCounterSale")}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => void handleOpenQuickBill("TAKEAWAY")}
                disabled={openBill.isPending}
              >
                {t("newTakeaway")}
              </Button>
            </div>
          )}
        </div>
      </header>

      {actionError && <Banner variant="error" title={actionError} />}

      {billRows.length === 0 ? (
        <section className="grid min-h-72 place-items-center rounded-3xl border border-dashed bg-card p-8 text-center shadow-sm">
          <div>
            <ReceiptText
              className="mx-auto size-12 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-xl font-semibold">{t("emptyTitle")}</h2>
            <p className="mt-2 max-w-prose text-base text-muted-foreground">
              {t("emptyBody")}
            </p>
          </div>
        </section>
      ) : (
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(12rem,0.75fr)_minmax(0,1.25fr)] lg:grid-cols-[minmax(15rem,0.75fr)_minmax(16rem,0.9fr)_minmax(20rem,1.25fr)]">
          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <Utensils aria-hidden="true" className="size-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">{t("billListTitle")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("billListBody")}
                </p>
              </div>
            </div>
            <div className="grid gap-2">
              {billRows.map((row) => {
                const active = row.id === selectedBillId;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => selectBill(row.id)}
                    className={`min-h-16 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? "border-primary bg-primary/10" : "bg-background hover:bg-muted"}`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate font-semibold">
                        {row.tableId
                          ? t("tableName", {
                              name:
                                tableNameById.get(
                                  row.tableId as unknown as string,
                                ) ?? t("unknownTable"),
                            })
                          : billTypeLabel(row.billType, (key) => t(key))}
                      </span>
                      {active && (
                        <Check
                          aria-hidden="true"
                          className="size-4 shrink-0 text-primary"
                        />
                      )}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {billTypeLabel(row.billType, (key) => t(key))} ·{" "}
                      {formatMoney(row.totalKurus, row.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
            {bills.data?.meta?.hasMore && (
              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full"
                onClick={() =>
                  setBillCursor(bills.data?.meta?.nextCursor ?? undefined)
                }
                disabled={bills.isFetching || !bills.data?.meta?.nextCursor}
              >
                {bills.isFetching ? t("loadingMore") : t("loadMore")}
              </Button>
            )}
            {canManageBill && (
              <button
                type="button"
                aria-label={t("newDineInOrder")}
                onClick={() => setNewOrderDialogOpen(true)}
                disabled={openBill.isPending}
                className="mt-4 flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-primary/50 bg-background text-primary transition-colors hover:bg-primary/5 disabled:cursor-wait disabled:opacity-60"
              >
                <span className="grid size-12 place-items-center rounded-full border-2 border-dashed border-primary">
                  <Plus aria-hidden="true" className="size-6" />
                </span>
                <span className="text-sm font-semibold">
                  {t("newDineInOrder")}
                </span>
              </button>
            )}
            {newOrderDialogOpen && (
              <div
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-6"
                role="presentation"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget)
                    setNewOrderDialogOpen(false);
                }}
              >
                <form
                  className="w-full max-w-lg rounded-3xl border bg-card p-5 shadow-2xl sm:p-6"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="new-dine-in-order-dialog-title"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleOpenDineInBill();
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3
                        id="new-dine-in-order-dialog-title"
                        className="text-xl font-semibold"
                      >
                        {t("newDineInOrder")}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t("newDineInOrderBody")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setNewOrderDialogOpen(false)}
                    >
                      {t("cancel")}
                    </Button>
                  </div>
                  <label className="mt-5 block">
                    <span className="text-sm font-medium">
                      {t("chooseTable")}
                    </span>
                    <select
                      value={newOrderTableId}
                      aria-label={t("chooseTable")}
                      onChange={(event) =>
                        setNewOrderTableId(event.target.value)
                      }
                      className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">{t("chooseTable")}</option>
                      {freeTables.map((table) => (
                        <option key={table.id} value={table.id}>
                          {table.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {freeTables.length === 0 && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      {t("noFreeTables")}
                    </p>
                  )}
                  <Button
                    type="submit"
                    size="lg"
                    className="mt-5 w-full"
                    disabled={!newOrderTableId || openBill.isPending}
                  >
                    {openBill.isPending ? t("creatingOrder") : t("createOrder")}
                  </Button>
                </form>
              </div>
            )}
          </section>

          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
            {billIsOpen ? (
              <>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">{t("menuTitle")}</h2>
                    <p className="text-sm text-muted-foreground">
                      {t("menuBody")}
                    </p>
                  </div>
                  <Utensils
                    aria-hidden="true"
                    className="size-5 text-primary"
                  />
                </div>
                <label className="relative block">
                  <span className="sr-only">{t("searchLabel")}</span>
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t("searchPlaceholder")}
                    className="min-h-12 w-full rounded-2xl border bg-background pl-11 pr-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                {barcodeEnabled && (
                  <form onSubmit={handleAddBarcode} className="mt-3 flex gap-2">
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">{t("barcodeLabel")}</span>
                      <input
                        value={barcodeInput}
                        onChange={(event) =>
                          setBarcodeInput(event.target.value)
                        }
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={t("barcodePlaceholder")}
                        aria-label={t("barcodeLabel")}
                        className="min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCameraScannerOpen(true)}
                      disabled={!bill || addItem.isPending}
                      aria-label={t("cameraOpen")}
                      title={t("cameraOpen")}
                      className="min-h-12 min-w-12 shrink-0 rounded-2xl px-3"
                    >
                      <Camera aria-hidden="true" className="size-5" />
                    </Button>
                    <Button
                      type="submit"
                      disabled={!bill || addItem.isPending}
                      className="min-h-12 shrink-0 rounded-2xl px-4"
                    >
                      {t("addBarcode")}
                    </Button>
                  </form>
                )}
                <label className="mt-3 block">
                  <span className="text-sm font-medium">{t("noteLabel")}</span>
                  <input
                    value={lineNote}
                    maxLength={120}
                    onChange={(event) => setLineNote(event.target.value)}
                    placeholder={t("notePlaceholder")}
                    className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                <div className="mt-4 grid max-h-[32rem] gap-2 overflow-y-auto pr-1">
                  {visibleProducts.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => void handleAddItem(product.id)}
                      disabled={!bill || addItem.isPending}
                      className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border bg-background p-3 text-left transition-colors hover:bg-muted disabled:cursor-wait disabled:opacity-60"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <ProductImage
                          src={
                            typeof product.imageUrl === "string"
                              ? product.imageUrl
                              : null
                          }
                          alt={product.name}
                          sizes="56px"
                          className="w-14 shrink-0"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">
                            {product.name}
                          </span>
                          <span className="mt-1 block text-sm text-muted-foreground">
                            {formatMoney(
                              product.unitPriceKurus,
                              product.currency,
                            )}
                          </span>
                        </span>
                      </span>
                      <Plus
                        aria-hidden="true"
                        className="size-5 shrink-0 text-primary"
                      />
                    </button>
                  ))}
                  {visibleProducts.length === 0 && (
                    <p className="rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
                      {t("noProducts")}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="grid min-h-72 place-items-center text-center">
                <div>
                  <ReceiptText
                    className="mx-auto size-10 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <h2 className="mt-4 text-xl font-semibold">
                    {t("historyWorkspaceTitle")}
                  </h2>
                  <p className="mt-2 text-base text-muted-foreground">
                    {t("historyWorkspaceBody")}
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5 lg:sticky lg:top-5 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
            {selectedBill.isLoading ? (
              <PosOsLoader label={t("billLoading")} fullScreen={false} />
            ) : selectedBill.isError || !bill ? (
              <div className="rounded-2xl border border-dashed p-5 text-base text-muted-foreground">
                {t("billUnavailable")}
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
                      {t("detailEyebrow")}
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold">
                      {bill.tableId
                        ? t("tableName", {
                            name:
                              tableNameById.get(
                                bill.tableId as unknown as string,
                              ) ?? t("unknownTable"),
                          })
                        : billTypeLabel(bill.billType, (key) => t(key))}
                    </h2>
                  </div>
                </div>
                <div className="mt-4">
                  <ServiceSnapshot bill={bill} />
                </div>
                <div className="mt-5 grid gap-2">
                  {groupedBillItems.map((group) => {
                    const actor = itemActor(group);
                    const hasActor = group.sourceItems.some(
                      (item) => optionalString(item.addedByUserName) !== null,
                    );
                    return (
                      <article
                        key={group.key}
                        className="rounded-2xl border bg-background p-2.5 sm:p-3"
                      >
                        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 items-start gap-3">
                            <ProductImage
                              src={group.imageUrl}
                              alt={group.productName}
                              sizes="48px"
                              className="size-12 shrink-0 rounded-xl"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold">
                                {group.productName}
                              </p>
                              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={t("decreaseItem", {
                                    name: group.productName,
                                  })}
                                  onClick={() =>
                                    void handleDecreaseGroup(group)
                                  }
                                  disabled={
                                    !billIsOpen ||
                                    group.quantity <= 1 ||
                                    !group.sourceItems.some(
                                      (item) => item.quantity === 1,
                                    ) ||
                                    itemControlsBusy
                                  }
                                  className="grid size-11 shrink-0 place-items-center rounded-xl border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <Minus
                                    aria-hidden="true"
                                    className="size-4"
                                  />
                                </button>
                                <span className="min-w-8 text-center text-sm font-semibold tabular-nums">
                                  {group.quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={t("increaseItem", {
                                    name: group.productName,
                                  })}
                                  onClick={() =>
                                    void handleIncreaseGroup(group)
                                  }
                                  disabled={
                                    !billIsOpen ||
                                    !group.productId ||
                                    itemControlsBusy
                                  }
                                  className="grid size-11 shrink-0 place-items-center rounded-xl border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <Plus aria-hidden="true" className="size-4" />
                                </button>
                                <span className="truncate text-sm text-muted-foreground">
                                  ×{" "}
                                  {formatMoney(
                                    group.unitPriceKurus,
                                    bill.currency,
                                  )}
                                </span>
                              </div>
                              {group.note && (
                                <p className="mt-2 text-sm text-muted-foreground">
                                  {group.note}
                                </p>
                              )}
                              {actor ? (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {t("addedBy", { name: actor })}
                                </p>
                              ) : hasActor ? (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {t("multipleActors")}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center justify-end gap-2 sm:ml-auto">
                            <span className="font-semibold">
                              {formatMoney(group.lineTotalKurus, bill.currency)}
                            </span>
                            {billIsOpen && (
                              <button
                                type="button"
                                aria-label={t("removeItem", {
                                  name: group.productName,
                                })}
                                onClick={() => void handleTrashGroup(group)}
                                disabled={itemControlsBusy}
                                className="touch-target inline-flex items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                              >
                                <Trash2 aria-hidden="true" className="size-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                  {bill.items.length === 0 && (
                    <div className="rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
                      {t("noItems")}
                    </div>
                  )}
                </div>
                <div className="mt-5 rounded-2xl bg-primary/10 p-4">
                  {bill.discountTotalKurus > 0 && (
                    <div className="flex items-center justify-between gap-3 text-base text-muted-foreground">
                      <span>{t("discountTotal")}</span>
                      <span>
                        -{formatMoney(bill.discountTotalKurus, bill.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 text-base text-muted-foreground">
                    <span>{t("remaining")}</span>
                    <span>
                      {formatMoney(remainingAmount(bill) ?? NaN, bill.currency)}
                    </span>
                  </div>
                  {paidTotalKurus !== null && (
                    <div className="mt-2 flex items-center justify-between gap-3 text-base text-muted-foreground">
                      <span>{t("paidTotal")}</span>
                      <span>{formatMoney(paidTotalKurus, bill.currency)}</span>
                    </div>
                  )}
                  {changeDueKurus !== null && changeDueKurus > 0 && (
                    <div className="mt-2 flex items-center justify-between gap-3 text-base text-muted-foreground">
                      <span>{t("changeDue")}</span>
                      <span>{formatMoney(changeDueKurus, bill.currency)}</span>
                    </div>
                  )}
                  {unappliedPaymentKurus !== null &&
                    unappliedPaymentKurus > 0 && (
                      <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-status-free/15 px-3 py-2 text-base font-semibold text-status-free">
                        <span>{t("unappliedPayment")}</span>
                        <span>
                          {formatMoney(unappliedPaymentKurus, bill.currency)}
                        </span>
                      </div>
                    )}
                  <div className="mt-2 flex items-center justify-between gap-3 text-xl font-semibold">
                    <span>{t("total")}</span>
                    <span>{formatMoney(bill.totalKurus, bill.currency)}</span>
                  </div>
                </div>
                {discountsEnabled && billIsOpen && canManageBill && (
                  <section className="mt-4 rounded-2xl border bg-background p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold">
                          {t("discountsTitle")}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {t("discountsBody")}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setDiscountOpen(true)}
                      >
                        {t("addDiscount")}
                      </Button>
                    </div>
                    <div className="mt-3 grid gap-2">
                      {discounts.map((discount) => (
                        <div
                          key={discount.id}
                          className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              -
                              {formatMoney(
                                discount.appliedAmountKurus,
                                bill.currency,
                              )}
                            </p>
                            <p className="truncate text-sm text-muted-foreground">
                              {discount.reason}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              void handleRemoveDiscount(discount.id)
                            }
                            disabled={removeDiscount.isPending}
                          >
                            {t("removeDiscount")}
                          </Button>
                        </div>
                      ))}
                      {discounts.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          {t("noDiscounts")}
                        </p>
                      )}
                    </div>
                  </section>
                )}
                {discountsEnabled &&
                  discountOpen &&
                  billIsOpen &&
                  canManageBill && (
                    <div
                      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-6"
                      role="presentation"
                      onMouseDown={(event) => {
                        if (event.target === event.currentTarget)
                          setDiscountOpen(false);
                      }}
                    >
                      <form
                        onSubmit={handleApplyDiscount}
                        className="w-full max-w-lg rounded-3xl border bg-card p-5 shadow-2xl sm:p-6"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="discount-dialog-title"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3
                              id="discount-dialog-title"
                              className="text-xl font-semibold"
                            >
                              {t("addDiscount")}
                            </h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {t("discountDialogBody")}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setDiscountOpen(false)}
                          >
                            {t("cancel")}
                          </Button>
                        </div>
                        <div className="mt-5 grid gap-4">
                          <label className="block">
                            <span className="text-sm font-medium">
                              {t("discountScope")}
                            </span>
                            <select
                              value={discountItemId}
                              onChange={(event) =>
                                setDiscountItemId(event.target.value)
                              }
                              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <option value="">{t("wholeBill")}</option>
                              {bill.items.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.productName}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block">
                            <span className="text-sm font-medium">
                              {t("discountKind")}
                            </span>
                            <select
                              value={discountKind}
                              onChange={(event) =>
                                setDiscountKind(
                                  event.target.value as "PERCENT" | "FIXED",
                                )
                              }
                              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <option value="PERCENT">{t("percent")}</option>
                              <option value="FIXED">{t("fixedAmount")}</option>
                            </select>
                          </label>
                          <label className="block">
                            <span className="text-sm font-medium">
                              {t("discountValue")}
                            </span>
                            <input
                              value={discountValue}
                              onChange={(event) =>
                                setDiscountValue(event.target.value)
                              }
                              inputMode="decimal"
                              placeholder={
                                discountKind === "PERCENT" ? "10" : "5.00"
                              }
                              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                          </label>
                          <label className="block">
                            <span className="text-sm font-medium">
                              {t("discountReason")}
                            </span>
                            <textarea
                              value={discountReason}
                              maxLength={500}
                              onChange={(event) =>
                                setDiscountReason(event.target.value)
                              }
                              className="mt-1 min-h-24 w-full resize-y rounded-2xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                          </label>
                          <Button
                            type="submit"
                            size="lg"
                            disabled={applyDiscount.isPending}
                          >
                            {applyDiscount.isPending
                              ? t("applyingDiscount")
                              : t("applyDiscount")}
                          </Button>
                        </div>
                      </form>
                    </div>
                  )}
                {showReceiptActions && (
                  <div className="mt-4">
                    {billIsOpen && (
                      <KitchenTicketPanel
                        bill={bill}
                        businessId={businessId}
                        canSend={canSendKitchenTicket}
                      />
                    )}
                    <BillReceiptPanel
                      billId={bill.id}
                      businessId={businessId}
                      billType={bill.billType}
                      kind="BILL_SUMMARY"
                      canPrint={canManageBill}
                      showReceiptActions={showReceiptActions}
                    />
                  </div>
                )}
                {!billIsOpen && fiscalDocumentsEnabled && (
                  <div className="mt-4">
                    <FiscalRecordsPanel
                      bill={bill}
                      businessId={businessId}
                      canManage={canManageBill}
                      onRefresh={() => selectedBill.refetch()}
                    />
                  </div>
                )}
                {!billIsOpen && fiscalDocumentsEnabled && (
                  <div className="mt-4">
                    <InvoicePanel
                      billId={bill.id}
                      businessId={businessId}
                      canManage={canManageBill}
                      onRefresh={() => selectedBill.refetch()}
                    />
                  </div>
                )}
                {bill.payments.length > 0 && (
                  <div className="mt-4 rounded-2xl border bg-background p-4">
                    <h3 className="text-base font-semibold">
                      {t("paymentParts")}
                    </h3>
                    <div className="mt-3 grid gap-2">
                      {bill.payments.map((payment, index) => (
                        <div
                          key={payment.id}
                          className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2 text-sm"
                        >
                          <span className="min-w-0 truncate">
                            {t("paymentPart", { number: index + 1 })} ·{" "}
                            {paymentMethodLabel(payment.method, (key) =>
                              t(key),
                            )}
                            {payment.voidedAt !== null &&
                              ` · ${t("voidedPayment")}`}
                          </span>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-semibold">
                              {formatMoney(payment.amountKurus, bill.currency)}
                            </span>
                            {canManageBill &&
                              billIsOpen &&
                              payment.voidedAt === null && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setVoidPaymentId(payment.id)}
                                  disabled={voidPayment.isPending}
                                >
                                  {t("voidPayment")}
                                </Button>
                              )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {canReadAuditLog && bill && (
                  <BillAuditLog businessId={businessId} billId={bill.id} />
                )}
                {voidPaymentId !== null && (
                  <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-6"
                    role="presentation"
                    onMouseDown={(event) => {
                      if (event.target === event.currentTarget)
                        setVoidPaymentId(null);
                    }}
                  >
                    <div
                      className="w-full max-w-lg rounded-3xl border bg-card p-5 shadow-2xl sm:p-6"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="void-payment-dialog-title"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3
                            id="void-payment-dialog-title"
                            className="text-xl font-semibold"
                          >
                            {t("voidPayment")}
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {t("voidPaymentBody")}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setVoidPaymentId(null)}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                      <label className="mt-5 block">
                        <span className="text-sm font-medium">
                          {t("voidReason")}
                        </span>
                        <textarea
                          value={voidReason}
                          maxLength={500}
                          onChange={(event) =>
                            setVoidReason(event.target.value)
                          }
                          className="mt-1 min-h-24 w-full resize-y rounded-2xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </label>
                      <Button
                        type="button"
                        size="lg"
                        className="mt-4 w-full"
                        onClick={() => void handleVoidPayment()}
                        disabled={voidPayment.isPending}
                      >
                        {voidPayment.isPending
                          ? t("voidingPayment")
                          : t("confirmVoidPayment")}
                      </Button>
                    </div>
                  </div>
                )}
                {canManageBill && billIsOpen && (
                  <div className="mt-4 grid gap-3 rounded-2xl border bg-background p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-sm font-medium">
                          {t("paymentAmount")}
                        </span>
                        <input
                          value={paymentAmount}
                          onChange={(event) =>
                            setPaymentAmount(event.target.value)
                          }
                          inputMode="decimal"
                          placeholder={
                            remainingAmount(bill) === null
                              ? undefined
                              : (remainingAmount(bill)! / 100).toFixed(2)
                          }
                          className="mt-1 min-h-12 w-full rounded-2xl border bg-card px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </label>
                      <label className="block">
                        <span className="text-sm font-medium">
                          {t("paymentMethod")}
                        </span>
                        <select
                          value={paymentMethod}
                          onChange={(event) =>
                            setPaymentMethod(
                              event.target.value as
                                "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER",
                            )
                          }
                          className="mt-1 min-h-12 w-full rounded-2xl border bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="CASH">{t("cash")}</option>
                          <option value="CARD">{t("card")}</option>
                          <option value="MEAL_VOUCHER">
                            {t("mealVoucher")}
                          </option>
                          <option value="OTHER">{t("other")}</option>
                        </select>
                      </label>
                    </div>
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => void handlePayment()}
                      disabled={recordPayment.isPending}
                    >
                      {recordPayment.isPending
                        ? t("recordingPayment")
                        : t("recordPayment")}
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      onClick={() => void handleClose()}
                      disabled={
                        closeBill.isPending ||
                        remainingAmount(bill) === null ||
                        remainingAmount(bill)! > 0
                      }
                    >
                      {closeBill.isPending ? t("closing") : t("closeBill")}
                    </Button>
                    <p className="text-sm text-muted-foreground">
                      {t("closeHint")}
                    </p>
                  </div>
                )}
                {canManageBill && billIsOpen && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {bill.billType !== "COUNTER" &&
                      bill.billType !== "TAKEAWAY" && (
                        <Button
                          type="button"
                          size="lg"
                          variant="outline"
                          onClick={() => setMoveDialogOpen(true)}
                          disabled={moveBill.isPending}
                        >
                          <MoveRight aria-hidden="true" />
                          {moveBill.isPending ? t("moving") : t("moveBill")}
                        </Button>
                      )}
                    <Button
                      type="button"
                      size="lg"
                      variant="destructive"
                      onClick={() => setCancelDialogOpen(true)}
                      disabled={cancelBill.isPending}
                    >
                      <Ban aria-hidden="true" />
                      {cancelBill.isPending ? t("cancelling") : t("cancelBill")}
                    </Button>
                  </div>
                )}
                {moveDialogOpen && billIsOpen && (
                  <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-6"
                    role="presentation"
                    onMouseDown={(event) => {
                      if (event.target === event.currentTarget)
                        setMoveDialogOpen(false);
                    }}
                  >
                    <form
                      className="w-full max-w-lg rounded-3xl border bg-card p-5 shadow-2xl sm:p-6"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="move-bill-dialog-title"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void handleMove();
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3
                            id="move-bill-dialog-title"
                            className="text-xl font-semibold"
                          >
                            {t("moveTable")}
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {t("moveDialogBody")}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setMoveDialogOpen(false)}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                      <label className="mt-5 block">
                        <span className="text-sm font-medium">
                          {t("moveTable")}
                        </span>
                        <select
                          value={moveTargetId}
                          onChange={(event) =>
                            setMoveTargetId(event.target.value)
                          }
                          className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="">{t("chooseTable")}</option>
                          {freeTables.map((table) => (
                            <option key={table.id} value={table.id}>
                              {table.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Button
                        type="submit"
                        size="lg"
                        className="mt-5 w-full"
                        disabled={!moveTargetId || moveBill.isPending}
                      >
                        {moveBill.isPending ? t("moving") : t("moveBill")}
                      </Button>
                    </form>
                  </div>
                )}
                {cancelDialogOpen && billIsOpen && (
                  <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-6"
                    role="presentation"
                    onMouseDown={(event) => {
                      if (event.target === event.currentTarget)
                        setCancelDialogOpen(false);
                    }}
                  >
                    <form
                      className="w-full max-w-lg rounded-3xl border border-destructive/30 bg-card p-5 shadow-2xl sm:p-6"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="cancel-bill-dialog-title"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void handleCancel();
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3
                            id="cancel-bill-dialog-title"
                            className="text-xl font-semibold"
                          >
                            {t("cancelBill")}
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {t("cancelDialogBody")}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setCancelDialogOpen(false)}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                      <label className="mt-5 block">
                        <span className="text-sm font-medium">
                          {t("cancelReason")}
                        </span>
                        <textarea
                          value={cancelReason}
                          maxLength={500}
                          onChange={(event) =>
                            setCancelReason(event.target.value)
                          }
                          placeholder={t("cancelReasonPlaceholder")}
                          className="mt-1 min-h-28 w-full resize-y rounded-2xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </label>
                      <Button
                        type="submit"
                        size="lg"
                        variant="destructive"
                        className="mt-5 w-full"
                        disabled={cancelBill.isPending}
                      >
                        {cancelBill.isPending
                          ? t("cancelling")
                          : t("cancelBill")}
                      </Button>
                    </form>
                  </div>
                )}
                {!canManageBill && (
                  <p className="mt-4 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
                    {t("readOnlyMoney")}
                  </p>
                )}
                <dl className="mt-6 grid gap-2 border-t pt-4 text-sm sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2">
                    <dt className="text-muted-foreground">
                      {t("statusFilter")}
                    </dt>
                    <dd className="font-semibold">
                      {billStatusLabel(bill.status, (key) => t(key))}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2">
                    <dt className="text-muted-foreground">
                      {t("billTypeFilter")}
                    </dt>
                    <dd className="font-semibold">
                      {billTypeLabel(bill.billType, (key) => t(key))}
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </section>
        </div>
      )}
      {closedBill && showReceiptActions && (
        <BillReceiptPanel
          billId={closedBill.id}
          businessId={businessId}
          billType={closedBill.billType}
          kind="PAYMENT_SLIP"
          canPrint={canManageBill}
          showReceiptActions={showReceiptActions}
        />
      )}
      {closedBill && (
        <FiscalRecordsPanel
          bill={closedBill}
          businessId={businessId}
          canManage={canManageBill}
          onRefresh={() => selectedBill.refetch()}
        />
      )}
      {closedBill && (
        <InvoicePanel
          billId={closedBill.id}
          businessId={businessId}
          canManage={canManageBill}
          onRefresh={() => selectedBill.refetch()}
        />
      )}
      <section className="grid gap-3 rounded-3xl border bg-card p-4 shadow-sm sm:grid-cols-3 sm:p-5">
        <label className="block">
          <span className="text-sm font-medium">{t("statusFilter")}</span>
          <select
            value={statusFilter}
            onChange={(event) => {
              resetBillHistory();
              setStatusFilter(event.target.value as BillStatus | "ALL");
            }}
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="OPEN">{t("statusOpen")}</option>
            <option value="CLOSED">{t("statusClosed")}</option>
            <option value="CANCELLED">{t("statusCancelled")}</option>
            <option value="ALL">{t("statusAll")}</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">{t("billTypeFilter")}</span>
          <select
            value={billTypeFilter}
            onChange={(event) => {
              resetBillHistory();
              setBillTypeFilter(event.target.value as BillType | "ALL");
            }}
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">{t("billTypeAll")}</option>
            <option value="DINE_IN">{t("dineIn")}</option>
            <option value="TAKEAWAY">{t("takeaway")}</option>
            <option value="COUNTER">{t("counter")}</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">{t("fiscalFilter")}</span>
          <select
            value={fiscalFilter}
            onChange={(event) => {
              resetBillHistory();
              setFiscalFilter(event.target.value as "ALL" | "missing");
            }}
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">{t("fiscalAll")}</option>
            <option value="missing">{t("fiscalMissing")}</option>
          </select>
        </label>
      </section>
      <CameraBarcodeScanner
        open={cameraScannerOpen}
        onClose={() => setCameraScannerOpen(false)}
        onDetected={(barcode) => {
          setBarcodeInput(barcode);
          void addBarcode(barcode);
        }}
      />
    </main>
  );
}
