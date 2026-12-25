/*
 * Reports history screen (Web PLAN 16.5).
 *
 * Chronological list of closed (or cancelled) bills, the receipts issued for
 * each bill, and the append-only audit log of what happened on it. Data comes
 * from the backend contracts only: `GET /v1/bills?status=...` (cursor
 * paginated), `GET /v1/receipts/bills/{billId}/receipts` and
 * `GET /v1/bills/{billId}/logs` (the last via the shared 16.3 audit-log
 * component, the first via the receipts hook). Reprints are explicit user
 * actions through `POST /v1/receipts/{receiptId}/reprint`; the backend
 * increments the print count and the UI marks the receipt as a copy, never
 * rewriting the immutable snapshot or its non-fiscal wording.
 *
 * No hard-delete or correction/void action is offered: the backend OpenAPI
 * snapshot exposes no such mutation for history, and a client must never
 * invent one. Money stays integer kurus on the wire and is formatted at
 * display time in the API currency.
 */
"use client";

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Ban, ReceiptText } from "lucide-react";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { Input } from "@/components/ui/input";
import { Money } from "@/components/money";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BillAuditLog } from "@/features/bills/components/bill-audit-log";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { useListReceiptsForBill } from "@/features/receipts/hooks/use-list-receipts-for-bill";
import { useReprintReceipt } from "@/features/receipts/hooks/use-reprint-receipt";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import { useMe } from "@/features/auth/hooks/use-me";
import { ReportsTabs } from "./reports-tabs";
import { useSessionState } from "@/lib/session/use-session-state";
import type {
  Bill,
  BillDiscount,
  BillPayment,
  Receipt,
  VatBreakdownLine,
} from "@/lib/api/types";

const HISTORY_PAGE_LIMIT = 20;

type HistoryStatus = "CLOSED" | "CANCELLED";

interface HistoryState {
  cursor: string | undefined;
  bills: Bill[];
  expandedId: string | null;
}

type HistoryAction =
  | { type: "RESET" }
  | { type: "SET_CURSOR"; cursor: string | undefined }
  | { type: "SET_BILLS"; bills: Bill[] }
  | { type: "APPEND_BILLS"; bills: Bill[] }
  | { type: "TOGGLE_EXPANDED"; billId: string };

function historyReducer(
  state: HistoryState,
  action: HistoryAction,
): HistoryState {
  switch (action.type) {
    case "RESET":
      return { cursor: undefined, bills: [], expandedId: null };
    case "SET_CURSOR":
      return { ...state, cursor: action.cursor };
    case "SET_BILLS":
      return { ...state, bills: action.bills };
    case "APPEND_BILLS":
      return {
        ...state,
        bills: [
          ...state.bills,
          ...action.bills.filter(
            (bill) => !state.bills.some((b) => b.id === bill.id),
          ),
        ],
      };
    case "TOGGLE_EXPANDED":
      return {
        ...state,
        expandedId: state.expandedId === action.billId ? null : action.billId,
      };
    default:
      return state;
  }
}

function billTypeKey(
  billType: Bill["billType"],
): "dineIn" | "takeaway" | "counter" {
  if (billType === "TAKEAWAY") return "takeaway";
  if (billType === "COUNTER") return "counter";
  return "dineIn";
}

function paymentMethodKey(
  method: BillPayment["method"],
): "cash" | "card" | "mealVoucher" | "other" {
  if (method === "CASH") return "cash";
  if (method === "CARD") return "card";
  if (method === "MEAL_VOUCHER") return "mealVoucher";
  return "other";
}

function receiptKindKey(kind: Receipt["kind"]): "billSummary" | "paymentSlip" {
  return kind === "PAYMENT_SLIP" ? "paymentSlip" : "billSummary";
}

function discountKindKey(kind: BillDiscount["kind"]): "percent" | "fixed" {
  return kind === "FIXED" ? "fixed" : "percent";
}

/**
 * The OpenAPI snapshot types several nullable text/date fields (and the line
 * `note`, which the schema declares as an object) as `Record<string, never> |
 * null` instead of `string | null`. At runtime they hold ISO strings or plain
 * text; narrow them for display so the UI never renders an object. This is a
 * display-time narrowing only — the backend remains the source of truth.
 */
function displayString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string") return value;
  }
  return "";
}

function formatDateTime(value: unknown, locale: string): string {
  const iso = displayString(value);
  if (!iso) return "";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/** The timestamp that closes/cancels the bill; cancelled bills keep their own time. */
function billTimestamp(bill: Bill): string {
  if (bill.status === "CANCELLED") {
    return firstString(bill.cancelledAt, bill.closedAt, bill.openedAt);
  }
  return firstString(bill.closedAt, bill.openedAt);
}

function BillTotals({ bill, locale }: { bill: Bill; locale: string }) {
  const t = useTranslations("ReportsHistoryPage");
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <dt className="text-muted-foreground">{t("subtotal")}</dt>
        <dd className="font-medium tabular-nums">
          <Money
            amountKurus={bill.subtotalKurus}
            currency={bill.currency}
            locale={locale}
          />
        </dd>
      </div>
      <div className="flex items-center justify-between gap-2">
        <dt className="text-muted-foreground">{t("discountTotal")}</dt>
        <dd className="font-medium tabular-nums">
          <Money
            amountKurus={bill.discountTotalKurus}
            currency={bill.currency}
            locale={locale}
          />
        </dd>
      </div>
      <div className="flex items-center justify-between gap-2">
        <dt className="text-muted-foreground">{t("paidTotal")}</dt>
        <dd className="font-medium tabular-nums">
          <Money
            amountKurus={bill.paidTotalKurus}
            currency={bill.currency}
            locale={locale}
          />
        </dd>
      </div>
      {Boolean(bill.tipTotalKurus) && (
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">{t("tipTotal")}</dt>
          <dd className="font-medium tabular-nums">
            <Money
              amountKurus={bill.tipTotalKurus!}
              currency={bill.currency}
              locale={locale}
            />
          </dd>
        </div>
      )}
      {bill.changeDueKurus > 0 && (
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">{t("changeDue")}</dt>
          <dd className="font-medium tabular-nums">
            <Money
              amountKurus={bill.changeDueKurus}
              currency={bill.currency}
              locale={locale}
            />
          </dd>
        </div>
      )}
      {bill.unappliedPaymentKurus !== undefined &&
        bill.unappliedPaymentKurus > 0 && (
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">{t("unappliedPayment")}</dt>
            <dd className="font-medium tabular-nums">
              <Money
                amountKurus={bill.unappliedPaymentKurus}
                currency={bill.currency}
                locale={locale}
              />
            </dd>
          </div>
        )}
      <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-1">
        <dt className="font-semibold">{t("total")}</dt>
        <dd className="font-semibold tabular-nums">
          <Money
            amountKurus={bill.totalKurus}
            currency={bill.currency}
            locale={locale}
          />
        </dd>
      </div>
    </dl>
  );
}

function BillItems({ bill, locale }: { bill: Bill; locale: string }) {
  const t = useTranslations("ReportsHistoryPage");
  return (
    <ul className="divide-y divide-border/70 text-sm">
      {bill.items.map((item) => {
        const note = displayString(item.note);
        return (
          <li
            key={item.id}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2"
          >
            <span className="min-w-0">
              <span className="font-medium">
                {item.quantity}× {item.productName}
              </span>
              {note && (
                <span className="block text-xs text-muted-foreground">
                  {t("note")}: {note}
                </span>
              )}
            </span>
            <span className="shrink-0 font-medium tabular-nums">
              <Money
                amountKurus={item.lineTotalKurus}
                currency={bill.currency}
                locale={locale}
              />
            </span>
          </li>
        );
      })}
      {bill.items.length === 0 && (
        <li className="py-2 text-muted-foreground">{t("noItems")}</li>
      )}
    </ul>
  );
}

function BillDiscounts({ bill, locale }: { bill: Bill; locale: string }) {
  const t = useTranslations("ReportsHistoryPage");
  if (bill.discounts.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("noDiscounts")}</p>;
  }
  return (
    <ul className="divide-y divide-border/70 text-sm">
      {bill.discounts.map((discount) => (
        <li
          key={discount.id}
          className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2"
        >
          <span className="min-w-0">
            <span className="font-medium">
              {t(`discountKind.${discountKindKey(discount.kind)}`)}
            </span>
            <span className="block text-xs text-muted-foreground">
              {discount.reason}
            </span>
          </span>
          <span className="shrink-0 font-medium tabular-nums">
            <Money
              amountKurus={discount.appliedAmountKurus}
              currency={bill.currency}
              locale={locale}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

function BillPayments({ bill, locale }: { bill: Bill; locale: string }) {
  const t = useTranslations("ReportsHistoryPage");
  if (bill.payments.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("noPayments")}</p>;
  }
  return (
    <ul className="divide-y divide-border/70 text-sm">
      {bill.payments.map((payment) => {
        const voidReason = displayString(payment.voidReason);
        return (
          <li
            key={payment.id}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2"
          >
            <span className="min-w-0">
              <span className="font-medium">
                {t(`paymentMethod.${paymentMethodKey(payment.method)}`)}
              </span>
              {payment.voidedAt && (
                <span className="block text-xs text-muted-foreground">
                  {t("voided")}
                  {voidReason
                    ? ` — ${t("voidReason", { reason: voidReason })}`
                    : ""}
                </span>
              )}
            </span>
            <span className="shrink-0 font-medium tabular-nums">
              <Money
                amountKurus={payment.amountKurus}
                currency={bill.currency}
                locale={locale}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function BillVatBreakdown({ bill, locale }: { bill: Bill; locale: string }) {
  const t = useTranslations("ReportsHistoryPage");
  const rows: VatBreakdownLine[] = bill.vatBreakdown ?? [];
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t("noVatBreakdown")}</p>
    );
  }
  return (
    <ul className="divide-y divide-border/70 text-sm">
      {rows.map((row) => (
        <li
          key={row.vatRatePercent}
          className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2"
        >
          <span className="font-medium">
            {t("vatRate", { rate: row.vatRatePercent })}
          </span>
          <span className="flex flex-wrap gap-x-3 tabular-nums">
            <span className="text-muted-foreground">
              {t("gross")}{" "}
              <Money
                amountKurus={row.grossKurus}
                currency={bill.currency}
                locale={locale}
              />
            </span>
            <span className="text-muted-foreground">
              {t("vat")}{" "}
              <Money
                amountKurus={row.vatKurus}
                currency={bill.currency}
                locale={locale}
              />
            </span>
            <span>
              <Money
                amountKurus={row.netKurus}
                currency={bill.currency}
                locale={locale}
              />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function ReceiptSnapshot({
  receipt,
  locale,
}: {
  receipt: Receipt;
  locale: string;
}) {
  const t = useTranslations("ReportsHistoryPage");
  const snapshot = receipt.snapshot;
  return (
    <div className="mt-3 space-y-3 rounded-2xl border bg-muted/30 p-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {t("receiptSnapshot")}
      </p>
      <ul className="divide-y divide-border/70">
        {(snapshot.lines ?? []).map((line, index) => {
          const note = displayString(line.note);
          return (
            <li
              key={`${line.productName}-${index}`}
              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-1.5"
            >
              <span className="min-w-0">
                <span className="font-medium">
                  {line.quantity}× {line.productName}
                </span>
                {note && (
                  <span className="block text-xs text-muted-foreground">
                    {t("note")}: {note}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-medium tabular-nums">
                <Money
                  amountKurus={line.lineTotalKurus}
                  currency={snapshot.currency}
                  locale={locale}
                />
              </span>
            </li>
          );
        })}
      </ul>
      {(snapshot.discounts ?? []).map((discount) => (
        <p
          key={discount.id}
          className="flex items-center justify-between gap-3"
        >
          <span className="text-muted-foreground">{discount.reason}</span>
          <span className="font-medium tabular-nums">
            <Money
              amountKurus={discount.appliedAmountKurus}
              currency={snapshot.currency}
              locale={locale}
            />
          </span>
        </p>
      ))}
      {(snapshot.payments ?? []).map((payment) => (
        <p key={payment.id} className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">
            {t(`paymentMethod.${paymentMethodKey(payment.method)}`)}
            {payment.voidedAt ? ` — ${t("voided")}` : ""}
          </span>
          <span className="font-medium tabular-nums">
            <Money
              amountKurus={payment.amountKurus}
              currency={snapshot.currency}
              locale={locale}
            />
          </span>
        </p>
      ))}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border/70 pt-2">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">{t("subtotal")}</dt>
          <dd className="font-medium tabular-nums">
            <Money
              amountKurus={snapshot.subtotalKurus}
              currency={snapshot.currency}
              locale={locale}
            />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">{t("discountTotal")}</dt>
          <dd className="font-medium tabular-nums">
            <Money
              amountKurus={snapshot.discountTotalKurus}
              currency={snapshot.currency}
              locale={locale}
            />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">{t("paidTotal")}</dt>
          <dd className="font-medium tabular-nums">
            <Money
              amountKurus={snapshot.paidTotalKurus}
              currency={snapshot.currency}
              locale={locale}
            />
          </dd>
        </div>
        {snapshot.changeDueKurus > 0 && (
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">{t("changeDue")}</dt>
            <dd className="font-medium tabular-nums">
              <Money
                amountKurus={snapshot.changeDueKurus}
                currency={snapshot.currency}
                locale={locale}
              />
            </dd>
          </div>
        )}
        <div className="col-span-2 flex items-center justify-between gap-2">
          <dt className="font-semibold">{t("total")}</dt>
          <dd className="font-semibold tabular-nums">
            <Money
              amountKurus={snapshot.totalKurus}
              currency={snapshot.currency}
              locale={locale}
            />
          </dd>
        </div>
      </dl>
    </div>
  );
}

function IssuedReceipts({
  businessId,
  billId,
  locale,
}: {
  businessId: string | null;
  billId: string;
  locale: string;
}) {
  const t = useTranslations("ReportsHistoryPage");
  const receipts = useListReceiptsForBill({
    businessId,
    billId,
    columns: 42,
  });
  const reprintReceipt = useReprintReceipt({ businessId });
  const [printReceipt, setPrintReceipt] = useState<Receipt | null>(null);
  const [reprintError, setReprintError] = useState<string | null>(null);

  useEffect(() => {
    if (!printReceipt) return;
    window.print();
  }, [printReceipt]);

  const handleReprint = async (receiptId: string) => {
    setReprintError(null);
    try {
      const reprinted = await reprintReceipt.mutateAsync({ receiptId });
      setPrintReceipt(reprinted);
    } catch {
      setReprintError(t("reprintError"));
    }
  };

  if (receipts.isLoading) {
    return (
      <div className="mt-3">
        <PosOsLoader label={t("loading")} inline />
      </div>
    );
  }

  if (receipts.isError) {
    return (
      <div className="mt-3">
        <Banner
          variant="error"
          title={t("errorTitle")}
          description={t("errorBody")}
        >
          <Button
            type="button"
            size="sm"
            onClick={() => void receipts.refetch()}
          >
            {t("retry")}
          </Button>
        </Banner>
      </div>
    );
  }

  const items = receipts.data?.data ?? [];

  return (
    <div className="mt-3 space-y-3">
      <h4 className="text-sm font-semibold">
        {t("issuedReceipts")} ({t("receiptsCount", { count: items.length })})
      </h4>
      {reprintError && (
        <Banner
          variant="error"
          title={reprintError}
          description={t("errorBody")}
        />
      )}
      {items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("noReceipts")}</p>
      )}
      {items.map((receipt) => (
        <div key={receipt.id} className="rounded-2xl border bg-muted/30 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">
                {t("receiptNumber", { number: receipt.receiptNo })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t(`receiptKind.${receiptKindKey(receipt.kind)}`)}
                {" · "}
                {formatDateTime(receipt.createdAt, locale)}
                {" · "}
                {receipt.printCount > 1
                  ? t("receiptCopy")
                  : t("receiptOriginal")}
              </p>
              {receipt.reprintedAt && (
                <p className="text-xs text-muted-foreground">
                  {t("reprintedAt", {
                    date: formatDateTime(receipt.reprintedAt, locale),
                  })}
                </p>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleReprint(receipt.id)}
              disabled={reprintReceipt.isPending}
              aria-label={t("reprintLabel", { number: receipt.receiptNo })}
            >
              {reprintReceipt.isPending ? t("reprinting") : t("reprint")}
            </Button>
          </div>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-medium text-primary">
              {t("receiptSnapshot")}
            </summary>
            <ReceiptSnapshot receipt={receipt} locale={locale} />
          </details>
        </div>
      ))}
    </div>
  );
}

function BillHistoryDetails({
  businessId,
  bill,
  tableNames,
  locale,
}: {
  businessId: string | null;
  bill: Bill;
  tableNames: ReadonlyMap<string, string>;
  locale: string;
}) {
  const t = useTranslations("ReportsHistoryPage");
  const cancellationReason = displayString(bill.cancellationReason);
  return (
    <div className="mt-3 space-y-4 rounded-2xl border bg-muted/20 p-3 sm:p-4">
      {cancellationReason && (
        <div className="rounded-2xl border border-border bg-card p-3 text-sm">
          <p className="font-medium">
            {t("cancellationReason", { reason: cancellationReason })}
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section>
          <h4 className="text-sm font-semibold">{t("itemsOrdered")}</h4>
          <div className="mt-2">
            <BillItems bill={bill} locale={locale} />
          </div>
        </section>
        <section>
          <h4 className="text-sm font-semibold">{t("totals")}</h4>
          <div className="mt-2">
            <BillTotals bill={bill} locale={locale} />
          </div>
        </section>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section>
          <h4 className="text-sm font-semibold">{t("discounts")}</h4>
          <div className="mt-2">
            <BillDiscounts bill={bill} locale={locale} />
          </div>
        </section>
        <section>
          <h4 className="text-sm font-semibold">{t("payments")}</h4>
          <div className="mt-2">
            <BillPayments bill={bill} locale={locale} />
          </div>
        </section>
      </div>
      <section>
        <h4 className="text-sm font-semibold">{t("vatBreakdown")}</h4>
        <div className="mt-2">
          <BillVatBreakdown bill={bill} locale={locale} />
        </div>
      </section>
      <IssuedReceipts
        businessId={businessId}
        billId={bill.id}
        locale={locale}
      />
      <section>
        <h4 className="text-sm font-semibold">{t("auditLog")}</h4>
        <div className="mt-2">
          <BillAuditLog
            businessId={businessId}
            billId={bill.id}
            tableNames={tableNames}
          />
        </div>
      </section>
    </div>
  );
}

export function ReportsHistoryPageContent() {
  const t = useTranslations("ReportsHistoryPage");
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;

  const [statusFilter, setStatusFilter] = useState<HistoryStatus>("CLOSED");
  const [sortFilter, setSortFilter] = useState<"newest" | "oldest">("newest");
  const [dateFieldFilter, setDateFieldFilter] = useState<
    "openedAt" | "closedAt"
  >("closedAt");
  const [fromFilter, setFromFilter] = useState<string | undefined>(undefined);
  const [toFilter, setToFilter] = useState<string | undefined>(undefined);
  const [actorFilter, setActorFilter] = useState<string | undefined>(undefined);
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER" | undefined
  >(undefined);
  const [billTypeFilter, setBillTypeFilter] = useState<
    "DINE_IN" | "TAKEAWAY" | "COUNTER" | undefined
  >(undefined);
  const [tableIdFilter, setTableIdFilter] = useState<string | undefined>(
    undefined,
  );

  const [historyState, dispatch] = useReducer(historyReducer, {
    cursor: undefined,
    bills: [],
    expandedId: null,
  });

  const billsQuery = useListBills({
    businessId,
    status: statusFilter,
    sort: sortFilter,
    dateField: dateFieldFilter,
    from: fromFilter,
    to: toFilter,
    actorUserId: actorFilter,
    paymentMethod: paymentMethodFilter,
    billType: billTypeFilter,
    tableId: tableIdFilter,
    cursor: historyState.cursor,
    limit: HISTORY_PAGE_LIMIT,
    enabled: Boolean(businessId),
  });

  const tables = useListTables({
    businessId,
    enabled: Boolean(businessId),
    limit: "all",
  });

  const tableNameById = useMemo(
    () =>
      new Map(
        (tables.data?.data ?? []).map(
          (table) => [table.id, table.name] as const,
        ),
      ),
    [tables.data?.data],
  );

  // Reset the cursor and accumulated rows whenever the status or any filter
  // changes so the next page never mixes different filter results.
  useEffect(() => {
    dispatch({ type: "RESET" });
  }, [
    statusFilter,
    sortFilter,
    dateFieldFilter,
    fromFilter,
    toFilter,
    actorFilter,
    paymentMethodFilter,
    billTypeFilter,
    tableIdFilter,
  ]);

  useEffect(() => {
    if (!billsQuery.data) return;
    if (!historyState.cursor) {
      dispatch({ type: "SET_BILLS", bills: billsQuery.data.data });
    } else {
      dispatch({ type: "APPEND_BILLS", bills: billsQuery.data.data });
    }
  }, [billsQuery.data, historyState.cursor]);

  // The server orders pages, but the screen promises chronological history, so
  // the accumulated list is always rendered newest-close first regardless of
  // the order pages arrive in.
  const orderedBills = useMemo(
    () =>
      [...historyState.bills].sort(
        (a, b) =>
          new Date(billTimestamp(b)).getTime() -
          new Date(billTimestamp(a)).getTime(),
      ),
    [historyState.bills],
  );

  const hasMore = Boolean(
    billsQuery.data?.meta.hasMore && billsQuery.data.meta.nextCursor,
  );
  const isInitialLoading =
    billsQuery.isLoading && historyState.bills.length === 0;

  const handleLoadMore = useCallback(() => {
    if (billsQuery.data?.meta.nextCursor) {
      dispatch({ type: "SET_CURSOR", cursor: billsQuery.data.meta.nextCursor });
    }
  }, [billsQuery.data]);

  const handleToggleExpanded = useCallback((billId: string) => {
    dispatch({ type: "TOGGLE_EXPANDED", billId });
  }, []);

  const hasAnyFilter = useMemo(
    () =>
      statusFilter !== "CLOSED" ||
      sortFilter !== "newest" ||
      dateFieldFilter !== "closedAt" ||
      Boolean(fromFilter) ||
      Boolean(toFilter) ||
      Boolean(actorFilter) ||
      Boolean(paymentMethodFilter) ||
      Boolean(billTypeFilter) ||
      Boolean(tableIdFilter),
    [
      statusFilter,
      sortFilter,
      dateFieldFilter,
      fromFilter,
      toFilter,
      actorFilter,
      paymentMethodFilter,
      billTypeFilter,
      tableIdFilter,
    ],
  );

  const handleClearFilters = useCallback(() => {
    setStatusFilter("CLOSED");
    setSortFilter("newest");
    setDateFieldFilter("closedAt");
    setFromFilter(undefined);
    setToFilter(undefined);
    setActorFilter(undefined);
    setPaymentMethodFilter(undefined);
    setBillTypeFilter(undefined);
    setTableIdFilter(undefined);
    dispatch({ type: "RESET" });
  }, []);

  if (isInitialLoading) {
    return (
      <main
        data-reports-history="true"
        className="mx-auto w-full max-w-5xl min-w-0 px-4 py-5 sm:px-6 sm:py-8"
      >
        <PosOsLoader label={t("loading")} />
      </main>
    );
  }

  if (billsQuery.isError) {
    return (
      <main
        data-reports-history="true"
        className="mx-auto w-full max-w-5xl min-w-0 px-4 py-5 sm:px-6 sm:py-8"
      >
        <Banner
          variant="error"
          title={t("errorTitle")}
          description={t("errorBody")}
        >
          <Button type="button" onClick={() => void billsQuery.refetch()}>
            {t("retry")}
          </Button>
        </Banner>
      </main>
    );
  }

  return (
    <main
      data-reports-history="true"
      className="mx-auto w-full max-w-5xl min-w-0 px-4 py-5 sm:px-6 sm:py-8"
    >
      <ReportsTabs active="bills" />
      <header className="relative isolate overflow-hidden rounded-3xl border bg-card/80 p-5 shadow-sm sm:p-7">
        <div className="absolute -right-16 -top-20 -z-10 size-56 rounded-full bg-primary/10 blur-3xl" />
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight break-words sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-prose text-base leading-7 text-muted-foreground">
          {t("body")}
        </p>
      </header>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label={t("statusLabel")}
          className="inline-flex w-full overflow-hidden rounded-2xl border bg-card p-1 shadow-sm sm:w-auto"
        >
          {(["CLOSED", "CANCELLED"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={statusFilter === value}
              onClick={() => setStatusFilter(value)}
              className="min-h-11 flex-1 rounded-xl px-4 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:flex-none"
            >
              {value === "CLOSED" ? t("statusClosed") : t("statusCancelled")}
            </button>
          ))}
        </div>
        <div className="mt-3 sm:mt-0 flex flex-wrap items-center gap-2 sm:gap-3">
          <div
            role="group"
            aria-label={t("sortLabel")}
            className="inline-flex overflow-hidden rounded-xl border bg-card p-1 shadow-sm"
          >
            {(["newest", "oldest"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={sortFilter === value}
                onClick={() => setSortFilter(value)}
                className="min-h-10 rounded-lg px-3 text-xs font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground whitespace-nowrap"
              >
                {value === "newest" ? t("sortNewest") : t("sortOldest")}
              </button>
            ))}
          </div>
          <div
            role="group"
            aria-label={t("dateFieldLabel")}
            className="inline-flex overflow-hidden rounded-xl border bg-card p-1 shadow-sm"
          >
            {(["openedAt", "closedAt"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={dateFieldFilter === value}
                onClick={() => setDateFieldFilter(value)}
                className="min-h-10 rounded-lg px-3 text-xs font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground whitespace-nowrap"
              >
                {value === "openedAt"
                  ? t("dateFieldOpened")
                  : t("dateFieldClosed")}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <label
              htmlFor="from-filter"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("from")}
            </label>
            <Input
              id="from-filter"
              type="date"
              value={fromFilter ?? ""}
              onChange={(event) =>
                setFromFilter(event.target.value || undefined)
              }
              className="w-32 sm:w-40 h-9 text-sm"
            />
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <label
              htmlFor="to-filter"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("to")}
            </label>
            <Input
              id="to-filter"
              type="date"
              value={toFilter ?? ""}
              onChange={(event) => setToFilter(event.target.value || undefined)}
              className="w-32 sm:w-40 h-9 text-sm"
            />
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <label
              htmlFor="actor-filter"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("actor")}
            </label>
            <Input
              id="actor-filter"
              type="text"
              placeholder={t("actorPlaceholder")}
              value={actorFilter ?? ""}
              onChange={(event) =>
                setActorFilter(event.target.value || undefined)
              }
              className="w-32 sm:w-48 h-9 text-sm"
            />
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <label
              htmlFor="payment-method-filter"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("paymentMethodLabel")}
            </label>
            <Select
              id="payment-method-filter"
              onValueChange={(value) =>
                setPaymentMethodFilter(
                  value === undefined || value === null
                    ? undefined
                    : (value as "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER"),
                )
              }
            >
              <SelectTrigger className="h-9 w-32 sm:w-48 text-sm">
                <SelectValue placeholder={t("paymentMethodPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">{t("paymentMethod.cash")}</SelectItem>
                <SelectItem value="CARD">{t("paymentMethod.card")}</SelectItem>
                <SelectItem value="MEAL_VOUCHER">
                  {t("paymentMethod.mealVoucher")}
                </SelectItem>
                <SelectItem value="OTHER">
                  {t("paymentMethod.other")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <label
              htmlFor="bill-type-filter"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("billTypeLabel")}
            </label>
            <Select
              id="bill-type-filter"
              onValueChange={(value) =>
                setBillTypeFilter(
                  value === undefined || value === null
                    ? undefined
                    : (value as "DINE_IN" | "TAKEAWAY" | "COUNTER"),
                )
              }
            >
              <SelectTrigger className="h-9 w-32 sm:w-48 text-sm">
                <SelectValue placeholder={t("billTypePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DINE_IN">{t("billType.dineIn")}</SelectItem>
                <SelectItem value="TAKEAWAY">
                  {t("billType.takeaway")}
                </SelectItem>
                <SelectItem value="COUNTER">{t("billType.counter")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <label
              htmlFor="table-filter"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("tableLabel")}
            </label>
            <Select
              id="table-filter"
              onValueChange={(value) =>
                setTableIdFilter(
                  value === undefined || value === null
                    ? undefined
                    : (value as string),
                )
              }
            >
              <SelectTrigger className="h-9 w-32 sm:w-48 text-sm">
                <SelectValue placeholder={t("tablePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {(tables.data?.data ?? []).map((table) => (
                  <SelectItem key={table.id} value={table.id}>
                    {table.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {hasAnyFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearFilters}
            >
              {t("clearFilters")}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground" role="status">
          {t("resultsCount", { count: orderedBills.length })}
        </p>
      </div>

      <section className="mt-4 space-y-3" aria-label={t("title")}>
        {orderedBills.length === 0 ? (
          <EmptyState
            icon={statusFilter === "CLOSED" ? ReceiptText : Ban}
            title={
              statusFilter === "CLOSED"
                ? t("emptyTitle")
                : t("emptyCancelledTitle")
            }
            description={
              statusFilter === "CLOSED"
                ? t("emptyDescription")
                : t("emptyCancelledDescription")
            }
          />
        ) : (
          orderedBills.map((bill) => {
            const isExpanded = historyState.expandedId === bill.id;
            const tableId = displayString(bill.tableId);
            return (
              <article
                key={bill.id}
                className="rounded-3xl border bg-card shadow-sm"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => handleToggleExpanded(bill.id)}
                  className="flex min-h-24 w-full flex-col gap-1 p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-5"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="font-semibold">
                      {bill.status === "CANCELLED"
                        ? `${t("cancelledAt")}: ${formatDateTime(billTimestamp(bill), locale)}`
                        : `${t("closedAt")}: ${formatDateTime(billTimestamp(bill), locale)}`}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {t(`billType.${billTypeKey(bill.billType)}`)}
                      {tableId
                        ? ` · ${t("table")}: ${
                            tableNameById.get(tableId) ?? t("unknownTable")
                          }`
                        : ` · ${t("noTable")}`}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="text-lg font-semibold tabular-nums">
                      <Money
                        amountKurus={bill.totalKurus}
                        currency={bill.currency}
                        locale={locale}
                      />
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {t("paidTotal")}:{" "}
                      <span className="font-medium text-foreground">
                        <Money
                          amountKurus={bill.paidTotalKurus}
                          currency={bill.currency}
                          locale={locale}
                        />
                      </span>
                      {bill.changeDueKurus > 0 && (
                        <>
                          {" · "}
                          {t("changeDue")}:{" "}
                          <span className="font-medium text-foreground">
                            <Money
                              amountKurus={bill.changeDueKurus}
                              currency={bill.currency}
                              locale={locale}
                            />
                          </span>
                        </>
                      )}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-xs text-muted-foreground"
                  >
                    {isExpanded ? t("hideDetails") : t("showDetails")}
                  </span>
                </button>
                {isExpanded && (
                  <div className="border-t border-border/70 p-4 sm:p-5">
                    <BillHistoryDetails
                      businessId={businessId}
                      bill={bill}
                      tableNames={tableNameById}
                      locale={locale}
                    />
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {hasMore && (
        <div className="mt-4 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={handleLoadMore}
            disabled={billsQuery.isFetching}
          >
            {billsQuery.isFetching ? t("loadingMore") : t("loadMore")}
          </Button>
        </div>
      )}
    </main>
  );
}
