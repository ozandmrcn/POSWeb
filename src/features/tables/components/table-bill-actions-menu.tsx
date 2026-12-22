/*
 * Occupied-table quick action menu (Web PLAN 16.9). Opened from the top-right
 * overflow trigger on an occupied table card. Renders as a bottom sheet on
 * phones and a centered dialog from `md`. Every bill mutation sends the
 * rendered bill `version` as `If-Match` and generates one `Idempotency-Key`
 * per intent (with the `crypto.getRandomValues()` fallback for HTTP/Tailscale
 * dev), so replay is safe and stale versions surface as `409 VERSION_CONFLICT`
 * instead of silently overwriting. "Transfer bill" has no POSBackend endpoint
 * yet, so it renders as a disabled unavailable state rather than pretending to
 * work. Printing is always explicit and user-triggered (a non-fiscal
 * `BILL_SUMMARY` snapshot), never automatic.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MoreVertical, ReceiptText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/money";
import { parseKurus } from "@/lib/money";
import type { Bill, Table } from "@/lib/api/types";
import { ApiError } from "@/lib/api/client";
import { useCancelBill } from "@/features/bills/hooks/use-cancel-bill";
import { useMoveBill } from "@/features/bills/hooks/use-move-bill";
import { useRecordBillPayment } from "@/features/bills/hooks/use-record-bill-payment";
import { useCreateReceipt } from "@/features/receipts/hooks/use-create-receipt";
import { useMergeBill } from "@/features/bills/hooks/use-merge-bill";
import type { CashSettlement } from "@/features/bills/hooks/use-record-bill-payment";

type MenuAction =
  | "cancel"
  | "move"
  | "pay"
  | "quickpay"
  | "print"
  | "merge"
  | "transfer"
  | null;

interface TableBillActionsMenuProps {
  bill: Bill;
  businessId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  freeTables: Table[];
  mergeTargets: Bill[];
  onActionComplete: () => void;
}

function isAccessReadOnlyError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "ACCESS_READ_ONLY";
}

export function TableBillActionsMenu({
  bill,
  businessId,
  open,
  onOpenChange,
  freeTables,
  mergeTargets,
  onActionComplete,
}: TableBillActionsMenuProps) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const [action, setAction] = useState<MenuAction>(null);
  const [error, setError] = useState<string | null>(null);

  const cancelBill = useCancelBill({ businessId });
  const moveBill = useMoveBill({ businessId });
  const recordPayment = useRecordBillPayment({ businessId });
  const createReceipt = useCreateReceipt({ businessId });
  const mergeBill = useMergeBill({ businessId });

  const busy =
    cancelBill.isPending ||
    moveBill.isPending ||
    recordPayment.isPending ||
    createReceipt.isPending ||
    mergeBill.isPending;

  const canManage =
    typeof businessId === "string" && businessId.length > 0 && !!bill;

  const remaining = bill.remainingTotalKurus ?? 0;

  const formatMoneyBill = (amountKurus: number) =>
    formatMoney(amountKurus, bill.currency ?? "TRY", locale);

  const tableName = typeof bill.tableId === "string" ? bill.tableId : null;

  const handleCancel = async (reason: string) => {
    setError(null);
    try {
      await cancelBill.mutateAsync({
        billId: bill.id,
        reason,
        version: bill.version,
      });
      onActionComplete();
      onOpenChange(false);
    } catch (err) {
      if (isVersionConflict(err)) {
        setError(t("versionConflict"));
      } else if (isAccessReadOnlyError(err)) {
        setError(t("writeDenied"));
      } else {
        setError(t("cancelError"));
      }
    }
  };

  const handleMove = async (targetTableId: string) => {
    setError(null);
    try {
      await moveBill.mutateAsync({
        billId: bill.id,
        tableId: targetTableId,
        version: bill.version,
      });
      onActionComplete();
      onOpenChange(false);
    } catch (err) {
      if (isVersionConflict(err)) {
        setError(t("versionConflict"));
      } else if (isAccessReadOnlyError(err)) {
        setError(t("writeDenied"));
      } else {
        setError(t("moveError"));
      }
    }
  };

  const handlePay = async (
    amountKurus: number,
    method: "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER",
    cashSettlement?: CashSettlement,
  ) => {
    setError(null);
    try {
      await recordPayment.mutateAsync({
        billId: bill.id,
        method,
        amountKurus,
        ...(method === "CASH" && cashSettlement ? { cashSettlement } : {}),
        version: bill.version,
      });
      onActionComplete();
      onOpenChange(false);
    } catch (err) {
      if (isVersionConflict(err)) {
        setError(t("versionConflict"));
      } else if (isAccessReadOnlyError(err)) {
        setError(t("writeDenied"));
      } else if (
        err instanceof ApiError &&
        err.code === "PAYMENT_EXCEEDS_REMAINING"
      ) {
        setError(t("paymentExceedsRemaining"));
      } else {
        setError(t("paymentError"));
      }
    }
  };

  const handleQuickPay = async () => {
    if (remaining <= 0) {
      setError(t("closeNotReady"));
      return;
    }
    setError(null);
    try {
      await recordPayment.mutateAsync({
        billId: bill.id,
        method: "CASH",
        amountKurus: remaining,
        cashSettlement: "RETURN_CHANGE",
        version: bill.version,
      });
      onActionComplete();
      onOpenChange(false);
    } catch (err) {
      if (isVersionConflict(err)) {
        setError(t("versionConflict"));
      } else if (isAccessReadOnlyError(err)) {
        setError(t("writeDenied"));
      } else {
        setError(t("paymentError"));
      }
    }
  };

  const handlePrint = async () => {
    setError(null);
    try {
      const receipt = await createReceipt.mutateAsync({
        billId: bill.id,
        kind: "BILL_SUMMARY",
      });
      // Receipt printing is always an explicit user action. The user opened
      // this menu and chose print, so print the returned snapshot now.
      if (receipt) {
        void window.print();
      }
      onActionComplete();
      onOpenChange(false);
    } catch (err) {
      if (isAccessReadOnlyError(err)) {
        setError(t("writeDenied"));
      } else {
        setError(t("printError"));
      }
    }
  };

  const handleMerge = async (targetBillId: string, targetVersion?: number) => {
    setError(null);
    try {
      await mergeBill.mutateAsync({
        billId: bill.id,
        targetBillId,
        targetVersion,
        version: bill.version,
      });
      onActionComplete();
      onOpenChange(false);
    } catch (err) {
      if (isVersionConflict(err)) {
        setError(t("versionConflict"));
      } else if (isAccessReadOnlyError(err)) {
        setError(t("writeDenied"));
      } else {
        setError(t("mergeError"));
      }
    }
  };

  function isVersionConflict(error: unknown): boolean {
    return error instanceof ApiError && error.code === "VERSION_CONFLICT";
  }

  const printDisabled = !(canManage && bill.status === "OPEN");
  const mergeDisabled = mergeTargets.length === 0 || !canManage;

  const currency = bill.currency ?? "TRY";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t("close")}>
        <DialogHeader>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("tableActions")}
          </p>
          <DialogTitle className="text-xl font-semibold">
            {tableName
              ? t("tableName", { name: tableName })
              : t("currentOrder")}
          </DialogTitle>
          <DialogDescription>
            {formatMoneyBill(bill.totalKurus ?? 0)} ·{" "}
            {t("versionLabel", {
              version: bill.version,
            })}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="mb-3 rounded-2xl bg-destructive/10 p-3 text-base text-destructive">
            {error}
          </div>
        )}

        {action === null ? (
          <div className="space-y-2">
            {canManage && (
              <>
                <Button
                  type="button"
                  size="lg"
                  variant="destructive"
                  disabled={busy}
                  className="min-h-12 w-full justify-between"
                  onClick={() => {
                    setError(null);
                    setAction("cancel");
                  }}
                >
                  {t("cancelBill")}
                  {cancelBill.isPending ? null : (
                    <Trash2 className="size-4 ml-2" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={busy || freeTables.length === 0}
                  className="min-h-12 w-full justify-between"
                  onClick={() => {
                    setError(null);
                    setAction("move");
                  }}
                >
                  {t("moveTable")}
                  {freeTables.length === 0 ? t("noFreeTablesShort") : null}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={busy || remaining <= 0}
                  className="min-h-12 w-full justify-between"
                  onClick={() => {
                    setError(null);
                    setAction("pay");
                  }}
                >
                  {t("pay")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={busy || remaining <= 0}
                  className="min-h-12 w-full justify-between"
                  onClick={handleQuickPay}
                >
                  {t("quickPay")}
                  {remaining > 0 ? ` (${formatMoneyBill(remaining)})` : null}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={busy || printDisabled}
                  className="min-h-12 w-full justify-between"
                  onClick={handlePrint}
                >
                  <ReceiptText className="size-4 mr-2" aria-hidden="true" />
                  {t("printReceipt")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={busy || mergeDisabled}
                  className="min-h-12 w-full justify-between"
                  onClick={() => {
                    setError(null);
                    setAction("merge");
                  }}
                >
                  {t("mergeTables")}
                  {mergeDisabled ? t("noMergeTargetsShort") : null}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled
                  className="min-h-12 w-full justify-between text-muted-foreground opacity-60"
                  onClick={() => {
                    setError(null);
                    setAction("transfer");
                  }}
                >
                  {t("transferBill")}
                  <span className="ml-2 text-xs">
                    {t("transferUnavailableShort")}
                  </span>
                </Button>
              </>
            )}
            {!canManage && (
              <p className="text-sm text-muted-foreground">
                {t("writeDenied")}
              </p>
            )}
          </div>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="min-h-12 w-full text-left"
              onClick={() => setAction(null)}
            >
              <MoreVertical className="size-4 mr-2" aria-hidden="true" />
              {t("back")}
            </Button>
            {action === "cancel" && (
              <CancelForm onSubmit={handleCancel} busy={cancelBill.isPending} />
            )}
            {action === "move" && (
              <MoveForm
                tables={freeTables}
                onSubmit={handleMove}
                busy={moveBill.isPending}
              />
            )}
            {action === "pay" && (
              <PayForm
                currency={currency}
                remaining={remaining}
                onSubmit={handlePay}
                busy={recordPayment.isPending}
              />
            )}
            {action === "print" && (
              <p className="text-sm text-muted-foreground">
                {t("printSending")}
              </p>
            )}
            {action === "merge" && (
              <MergeForm
                targets={mergeTargets}
                currency={currency}
                onSubmit={handleMerge}
                busy={mergeBill.isPending}
              />
            )}
            {action === "transfer" && (
              <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
                <p className="font-semibold">{t("transferBill")}</p>
                <p className="mt-1 text-muted-foreground">
                  {t("transferUnavailable")}
                </p>
              </div>
            )}
            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={() => setAction(null)}
              >
                {t("cancel")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CancelForm({
  onSubmit,
  busy,
}: {
  onSubmit: (reason: string) => void;
  busy: boolean;
}) {
  const t = useTranslations("TablesPage");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (reason.trim().length < 1 || reason.trim().length > 500) {
      setError(t("cancelReasonError"));
      return;
    }
    onSubmit(reason.trim());
  };

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label className="block">
          <span className="text-sm font-medium">{t("cancelReason")}</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            className="min-h-24 w-full resize-y rounded-2xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            // reset handled by parent back navigation
          }}
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={busy || !reason.trim().length}
        >
          {busy ? t("cancelling") : t("cancelBill")}
        </Button>
      </div>
    </form>
  );
}

function MoveForm({
  tables,
  onSubmit,
  busy,
}: {
  tables: Table[];
  onSubmit: (tableId: string) => void;
  busy: boolean;
}) {
  const t = useTranslations("TablesPage");
  const [targetId, setTargetId] = useState("");

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("moveDialogBody")}</p>
      <label className="block">
        <span className="text-sm font-medium">{t("chooseTable")}</span>
        <select
          value={targetId}
          onChange={(event) => setTargetId(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{t("chooseTable")}</option>
          {tables.map((table) => (
            <option key={table.id} value={table.id}>
              {table.name}
            </option>
          ))}
        </select>
      </label>
      {tables.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("noFreeTables")}</p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            // reset handled by parent back navigation
          }}
        >
          {t("cancel")}
        </Button>
        <Button
          type="button"
          size="lg"
          disabled={busy || !targetId}
          onClick={() => void onSubmit(targetId)}
        >
          {busy ? t("moving") : t("moveBill")}
        </Button>
      </div>
    </div>
  );
}

function PayForm({
  currency,
  remaining,
  onSubmit,
  busy,
}: {
  currency: string;
  remaining: number;
  onSubmit: (
    amountKurus: number,
    method: "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER",
    cashSettlement?: CashSettlement,
  ) => void;
  busy: boolean;
}) {
  const t = useTranslations("TablesPage");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<
    "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER"
  >("CASH");
  const [cashSettlement, setCashSettlement] =
    useState<CashSettlement>("RETURN_CHANGE");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const amountKurus = parseKurus(amount);
    if (amountKurus === null || amountKurus <= 0) {
      return;
    }
    onSubmit(
      amountKurus,
      method,
      method === "CASH" ? cashSettlement : undefined,
    );
  };

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label className="block">
          <span className="text-sm font-medium">{t("paymentAmount")}</span>
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            placeholder={
              remaining === 0 ? undefined : (remaining / 100).toFixed(2)
            }
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {t("amountHint", { currency })}
          </p>
        </label>
        <label className="block">
          <span className="text-sm font-medium">{t("paymentMethod")}</span>
          <select
            value={method}
            onChange={(event) =>
              setMethod(
                event.target.value as
                  "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER",
              )
            }
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="CASH">{t("cash")}</option>
            <option value="CARD">{t("card")}</option>
            <option value="MEAL_VOUCHER">{t("mealVoucher")}</option>
            <option value="OTHER">{t("other")}</option>
          </select>
        </label>
        {method === "CASH" && (
          <label className="block">
            <span className="text-sm font-medium">{t("cashSettlement")}</span>
            <select
              value={cashSettlement}
              onChange={(event) =>
                setCashSettlement(event.target.value as CashSettlement)
              }
              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="RETURN_CHANGE">{t("returnChange")}</option>
              <option value="KEEP_AS_CREDIT">{t("keepAsCredit")}</option>
            </select>
          </label>
        )}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            // reset handled by parent back navigation
          }}
        >
          {t("cancel")}
        </Button>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? t("recordingPayment") : t("recordPayment")}
        </Button>
      </div>
    </form>
  );
}

function MergeForm({
  targets,
  currency,
  onSubmit,
  busy,
}: {
  targets: Bill[];
  currency: string;
  onSubmit: (targetBillId: string, targetVersion?: number) => void;
  busy: boolean;
}) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const [targetId, setTargetId] = useState("");

  const formatMoneyBill = (amountKurus: number) =>
    formatMoney(amountKurus, currency, locale);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("mergeDialogBody")}</p>
      <label className="block">
        <span className="text-sm font-medium">{t("mergeTarget")}</span>
        <select
          value={targetId}
          onChange={(event) => setTargetId(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{t("mergeTarget")}</option>
          {targets.map((target) => {
            const targetTableName =
              typeof target.tableId === "string" ? target.tableId : null;
            return (
              <option key={target.id} value={target.id}>
                {targetTableName
                  ? t("tableName", { name: targetTableName })
                  : t("currentOrder")}
                {` · ${formatMoneyBill(target.totalKurus ?? 0)}`}
              </option>
            );
          })}
        </select>
      </label>
      {targets.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("noMergeTargets")}</p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            // reset handled by parent back navigation
          }}
        >
          {t("cancel")}
        </Button>
        <Button
          type="button"
          size="lg"
          disabled={busy || !targetId}
          onClick={() => {
            const target = targets.find((t) => t.id === targetId);
            void onSubmit(targetId, target?.version);
          }}
        >
          {busy ? t("merging") : t("mergeTables")}
        </Button>
      </div>
    </div>
  );
}
