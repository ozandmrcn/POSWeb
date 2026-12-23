/*
 * Quick actions of an occupied table, opened from its "…" button: a tile grid
 * in the order the cashier needs them, payment first. Paying opens the payment
 * screen (its own route); quick pay, cancel, move and merge open inside this
 * dialog. Every bill write sends the rendered `version` as `If-Match`, so a
 * stale screen ends in `409 VERSION_CONFLICT` instead of overwriting.
 *
 * "Transfer" has no backend endpoint yet and is shown as unavailable.
 *
 * Receipts are handed to the parent (`onPrint`): paying and closing removes
 * the bill, and with it this menu, before the browser can print.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRightLeft,
  CreditCard,
  Merge,
  Printer,
  Send,
  Undo2,
  Zap,
} from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuickPayForm } from "@/features/bills/components/quick-pay-form";
import { useCancelBill } from "@/features/bills/hooks/use-cancel-bill";
import { useMergeBill } from "@/features/bills/hooks/use-merge-bill";
import { useMoveBill } from "@/features/bills/hooks/use-move-bill";
import { useSendBill } from "@/features/bills/hooks/use-send-bill";
import { useCreateReceipt } from "@/features/receipts/hooks/use-create-receipt";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import type { Bill, Receipt, SendBillResponse, Table } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { KitchenTicketView } from "./kitchen-ticket-view";

type MenuView = "quickPay" | "cancel" | "move" | "merge" | "ticket" | null;

interface TableBillActionsMenuProps {
  bill: Bill;
  businessId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  freeTables: Table[];
  mergeTargets: Bill[];
  /** Table names by id; bills only carry the table id. */
  tableNames: ReadonlyMap<string, string>;
  /** Device preference: hides the print actions when receipts are off. */
  showPrint: boolean;
  onPrint: (receipt: Receipt) => void;
  /** A closed bill whose receipt failed; this menu is already gone. */
  onPrintFailed: () => void;
  /** The bill left this table (closed, cancelled, moved or merged). */
  onActionComplete: () => void;
}

export function TableBillActionsMenu({
  bill,
  businessId,
  open,
  onOpenChange,
  freeTables,
  mergeTargets,
  tableNames,
  showPrint,
  onPrint,
  onPrintFailed,
  onActionComplete,
}: TableBillActionsMenuProps) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const router = useRouter();
  const [view, setView] = useState<MenuView>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stations, setStations] = useState<SendBillResponse["stations"]>([]);

  const cancelBill = useCancelBill({ businessId });
  const moveBill = useMoveBill({ businessId });
  const createReceipt = useCreateReceipt({ businessId });
  const mergeBill = useMergeBill({ businessId });
  const sendBill = useSendBill({ businessId });
  const busy =
    cancelBill.isPending ||
    moveBill.isPending ||
    createReceipt.isPending ||
    mergeBill.isPending ||
    sendBill.isPending;

  const hasItems = (bill.items?.length ?? 0) > 0;
  const tableId = typeof bill.tableId === "string" ? bill.tableId : null;
  const tableName = (tableId && tableNames.get(tableId)) || t("currentOrder");

  /** Runs one write; false means the message is already on screen. */
  const run = async (
    write: () => Promise<unknown>,
    fallback:
      "cancelError" | "moveError" | "mergeError" | "printError" | "sendError",
  ): Promise<boolean> => {
    setError(null);
    setNotice(null);
    try {
      await write();
      return true;
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "VERSION_CONFLICT")
        setError(t("versionConflict"));
      else if (failure instanceof ApiError && failure.status === 403)
        setError(t("writeDenied"));
      else setError(t(fallback));
      return false;
    }
  };
  const leaveTable = async (
    write: () => Promise<unknown>,
    fallback: "cancelError" | "moveError" | "mergeError",
  ) => {
    if (!(await run(write, fallback))) return;
    onOpenChange(false);
    onActionComplete();
  };

  const handlePrint = () =>
    run(async () => {
      onPrint(
        await createReceipt.mutateAsync({
          billId: bill.id,
          kind: "BILL_SUMMARY",
        }),
      );
      onOpenChange(false);
    }, "printError");
  const handleSend = () =>
    run(async () => {
      const response = await sendBill.mutateAsync({
        billId: bill.id,
        version: bill.version,
      });
      setStations(response.stations);
      setView("ticket");
    }, "sendError");

  const show = (next: MenuView) => {
    setError(null);
    setNotice(null);
    setView(next);
  };

  const tiles = [
    {
      key: "pay",
      icon: CreditCard,
      disabled: !hasItems || !tableId,
      onClick: () => {
        onOpenChange(false);
        router.push(`/tables/${tableId}/pay`);
      },
    },
    {
      key: "quickPay",
      icon: Zap,
      disabled: bill.remainingTotalKurus <= 0,
      onClick: () => show("quickPay"),
    },
    { key: "cancelBill", icon: Undo2, onClick: () => show("cancel") },
    ...(showPrint
      ? [
          {
            key: "printReceipt",
            icon: Printer,
            disabled: !hasItems,
            onClick: () => void handlePrint(),
          } as const,
        ]
      : []),
    {
      key: "moveTable",
      icon: ArrowRightLeft,
      disabled: freeTables.length === 0,
      hint: freeTables.length === 0 ? t("noFreeTablesShort") : undefined,
      onClick: () => show("move"),
    },
    {
      key: "mergeTables",
      icon: Merge,
      disabled: mergeTargets.length === 0,
      hint: mergeTargets.length === 0 ? t("noMergeTargetsShort") : undefined,
      onClick: () => show("merge"),
    },
    {
      key: "transferBill",
      icon: ArrowDownUp,
      disabled: true,
      hint: t("transferUnavailableShort"),
      onClick: () => undefined,
    },
    {
      key: "sendToKitchen",
      icon: Send,
      disabled: !hasItems,
      onClick: () => void handleSend(),
    },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeLabel={t("close")}
        className="rounded-t-3xl md:max-w-2xl md:rounded-3xl md:p-6"
      >
        <DialogHeader className="pr-12">
          <DialogTitle className="text-2xl leading-tight font-semibold break-words">
            {tableName}
          </DialogTitle>
          <DialogDescription className="text-base">
            {view === "quickPay"
              ? t("quickPayBody", {
                  amount: formatMoney(
                    bill.remainingTotalKurus,
                    bill.currency,
                    locale,
                  ),
                })
              : t("tableActionsBody")}
          </DialogDescription>
        </DialogHeader>

        {error && <Banner variant="error" title={error} />}
        {notice && <Banner variant="success" title={notice} />}

        {view === null ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            {tiles.map((tile) => {
              const Icon = tile.icon;
              const hint = "hint" in tile ? tile.hint : undefined;
              return (
                <button
                  key={tile.key}
                  type="button"
                  data-table-action={tile.key}
                  disabled={busy || ("disabled" in tile && tile.disabled)}
                  onClick={tile.onClick}
                  className={cn(
                    "flex min-h-24 min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border bg-background p-2 text-center text-base leading-tight font-semibold transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-28 [@media(hover:hover)]:hover:border-primary/60 [@media(hover:hover)]:hover:bg-muted",
                    tile.key === "pay" && "border-primary bg-primary/10",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-7 shrink-0",
                      tile.key === "cancelBill"
                        ? "text-destructive"
                        : "text-primary",
                    )}
                  />
                  <span className="max-w-full break-words">{t(tile.key)}</span>
                  {hint && (
                    <span className="text-xs font-normal text-muted-foreground">
                      {hint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <>
            {view === "quickPay" && (
              <QuickPayForm
                bill={bill}
                businessId={businessId}
                showPrint={showPrint}
                onPaid={(result) => {
                  if (result.receipt) onPrint(result.receipt);
                  if (result.receiptFailed && result.bill.status !== "CLOSED") {
                    setView(null);
                    setError(t("paidButPrintFailed"));
                    return;
                  }
                  if (result.bill.status !== "CLOSED") {
                    setView(null);
                    setNotice(t("paymentRecorded"));
                    return;
                  }
                  onOpenChange(false);
                  if (result.receiptFailed) {
                    onPrintFailed();
                    return;
                  }
                  // Leaving the page now would cancel the print.
                  if (!result.receipt) onActionComplete();
                }}
              />
            )}
            {view === "cancel" && (
              <CancelForm
                onSubmit={(reason) =>
                  void leaveTable(
                    () =>
                      cancelBill.mutateAsync({
                        billId: bill.id,
                        reason,
                        version: bill.version,
                      }),
                    "cancelError",
                  )
                }
                busy={cancelBill.isPending}
              />
            )}
            {view === "move" && (
              <MoveForm
                tables={freeTables}
                onSubmit={(target) =>
                  void leaveTable(
                    () =>
                      moveBill.mutateAsync({
                        billId: bill.id,
                        tableId: target,
                        version: bill.version,
                      }),
                    "moveError",
                  )
                }
                busy={moveBill.isPending}
              />
            )}
            {view === "merge" && (
              <MergeForm
                targets={mergeTargets}
                tableNames={tableNames}
                currency={bill.currency}
                onSubmit={(targetBillId, targetVersion) =>
                  void leaveTable(
                    () =>
                      mergeBill.mutateAsync({
                        billId: bill.id,
                        targetBillId,
                        targetVersion,
                        version: bill.version,
                      }),
                    "mergeError",
                  )
                }
                busy={mergeBill.isPending}
              />
            )}
            {view === "ticket" && (
              <KitchenTicketView stations={stations} tableName={tableName} />
            )}
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              onClick={() => show(null)}
            >
              <ArrowLeft aria-hidden="true" />
              {t("back")}
            </Button>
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

function MergeForm({
  targets,
  tableNames,
  currency,
  onSubmit,
  busy,
}: {
  targets: Bill[];
  tableNames: ReadonlyMap<string, string>;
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
              typeof target.tableId === "string"
                ? tableNames.get(target.tableId)
                : undefined;
            return (
              <option key={target.id} value={target.id}>
                {targetTableName ?? t("currentOrder")}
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
