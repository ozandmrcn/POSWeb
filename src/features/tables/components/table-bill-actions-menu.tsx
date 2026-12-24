/*
 * Quick actions of an occupied table, opened from its "…" button: a tile grid
 * in the order the cashier needs them, payment first. Paying opens the payment
 * screen (its own route); quick pay, cancel, move and transfer open inside this
 * dialog. Every bill write sends the rendered `version` as `If-Match`, so a
 * stale screen ends in `409 VERSION_CONFLICT` instead of overwriting.
 *
 * "Transfer" empties this bill into another open bill. "Merge tables" keeps
 * every table on one bill until "Separate tables"; meanwhile the bill cannot be
 * moved or transferred. Only actions the user has the permission for are shown.
 *
 * A counter or takeaway sale has no table: it can move onto one, but there is
 * nothing to merge or separate.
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
  FileText,
  Merge,
  Split,
  Printer,
  Send,
  Undo2,
  Zap,
} from "lucide-react";
import { ActionTile } from "@/components/action-tile";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { billTableIds, billsByTable } from "@/features/bills/bill-display";
import { QuickPayForm } from "@/features/bills/components/quick-pay-form";
import { useCancelBill } from "@/features/bills/hooks/use-cancel-bill";
import { useMergeBill } from "@/features/bills/hooks/use-merge-bill";
import { useMoveBill } from "@/features/bills/hooks/use-move-bill";
import { useSendBill } from "@/features/bills/hooks/use-send-bill";
import type { PermissionHolder } from "@/features/permissions/may-user";
import { useCreateReceipt } from "@/features/receipts/hooks/use-create-receipt";
import { useRouter } from "@/i18n/navigation";
import type { Bill, Receipt, SendBillResponse, Table } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { useTableLabels } from "../hooks/use-table-labels";
import { useFloorArea } from "../hooks/use-floor-area";
import { isSaleBill, saleName, saleRouteId, saleTypeOf } from "../order-target";
import { mayUseTableAction, tableActionErrorKey } from "../table-actions";
import { KitchenTicketView } from "./kitchen-ticket-view";
import { LinkTablesForm } from "./link-tables-form";
import { TransferBillForm } from "./transfer-bill-form";
import { UnlinkTablesForm } from "./unlink-tables-form";

type MenuView =
  | "quickPay"
  | "cancel"
  | "move"
  | "transfer"
  | "merge"
  | "separate"
  | "ticket"
  | null;

interface TableBillActionsMenuProps {
  bill: Bill;
  /** The table the menu was opened on; null for a sale without one. */
  table: Table | null;
  /** The whole floor and its open bills, for targets and names. */
  tables: readonly Table[];
  openBills: readonly Bill[];
  /** The signed-in user, whose permissions decide which actions show. */
  me: PermissionHolder;
  businessId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Device preference: hides the print actions when receipts are off. */
  showPrint: boolean;
  onPrint: (receipt: Receipt) => void;
  /** A closed bill whose receipt failed; this menu is already gone. */
  onPrintFailed: () => void;
  /** The bill left this table (closed, cancelled, moved or transferred). */
  onActionComplete: () => void;
}

export function TableBillActionsMenu({
  bill,
  table,
  tables,
  openBills,
  me,
  businessId,
  open,
  onOpenChange,
  showPrint,
  onPrint,
  onPrintFailed,
  onActionComplete,
}: TableBillActionsMenuProps) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const router = useRouter();
  const { withArea } = useFloorArea();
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
  const group = table?.group ?? null;
  const occupied = billsByTable(openBills);
  // A bill cannot move onto a linked table, even one without a bill.
  const freeTables = tables.filter(
    (item) => item.isActive && !item.group && !occupied.has(item.id),
  );
  // Counter and takeaway bills have no table to transfer to.
  const transferTargets = openBills.filter(
    (item) => item.id !== bill.id && billTableIds(item).length > 0,
  );
  // With the area in front, also on the kitchen ticket.
  const { labels, joinLabels } = useTableLabels(tables, businessId);
  // The tables may be separated on another device while the form is open.
  const shownView = view === "separate" && !group ? null : view;
  const nameOf = (item: Bill) =>
    isSaleBill(item)
      ? saleName(item, t(`saleType.${saleTypeOf(item)}`))
      : (joinLabels(billTableIds(item)) ?? t("currentOrder"));
  const tableName = nameOf(bill);

  /** Runs one write; false means the message is already on screen. */
  const run = async (
    write: () => Promise<unknown>,
    fallback:
      | "cancelError"
      | "moveError"
      | "transferError"
      | "printError"
      | "sendError",
  ): Promise<boolean> => {
    setError(null);
    setNotice(null);
    try {
      await write();
      return true;
    } catch (failure) {
      setError(t(tableActionErrorKey(failure, fallback)));
      return false;
    }
  };
  const leaveTable = async (
    write: () => Promise<unknown>,
    fallback: "cancelError" | "moveError" | "transferError",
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
      disabled: !hasItems,
      onClick: () => {
        onOpenChange(false);
        router.push(
          withArea(`/tables/${table?.id ?? saleRouteId(bill.id)}/pay`),
        );
      },
    },
    {
      key: "quickPay",
      icon: Zap,
      // Also with nothing left to pay: it is the quick way to close.
      disabled: !hasItems,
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
      label: table ? undefined : t("moveToTable"),
      icon: ArrowRightLeft,
      disabled: Boolean(group) || freeTables.length === 0,
      hint: group
        ? t("separateFirstShort")
        : freeTables.length === 0
          ? t("noFreeTablesShort")
          : undefined,
      onClick: () => show("move"),
    },
    ...(group
      ? [
          {
            key: "separateTables",
            icon: Split,
            onClick: () => show("separate"),
          } as const,
        ]
      : table
        ? [
            {
              key: "mergeTables",
              icon: Merge,
              onClick: () => show("merge"),
            } as const,
          ]
        : []),
    {
      key: "transferBill",
      icon: ArrowDownUp,
      disabled: Boolean(group) || transferTargets.length === 0,
      hint: group
        ? t("separateFirstShort")
        : transferTargets.length === 0
          ? t("noTransferTargetsShort")
          : undefined,
      onClick: () => show("transfer"),
    },
    {
      key: "sendToKitchen",
      icon: Send,
      disabled: !hasItems,
      onClick: () => void handleSend(),
    },
    // Announced only: the backend has no e-document provider yet.
    {
      key: "eInvoice",
      icon: FileText,
      disabled: true,
      hint: t("comingSoon"),
      onClick: undefined,
    },
  ] as const;
  const allowedTiles = tiles.filter((tile) => mayUseTableAction(me, tile.key));
  const finish = () => onOpenChange(false);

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
            {view !== "quickPay"
              ? t("tableActionsBody")
              : bill.remainingTotalKurus <= 0
                ? t("quickPayNothingLeft")
                : t("quickPayBody", {
                    amount: formatMoney(
                      bill.remainingTotalKurus,
                      bill.currency,
                      locale,
                    ),
                  })}
          </DialogDescription>
        </DialogHeader>

        {error && <Banner variant="error" title={error} />}
        {notice && <Banner variant="success" title={notice} />}

        {shownView === null ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            {allowedTiles.map((tile) => (
              <ActionTile
                key={tile.key}
                data-table-action={tile.key}
                icon={tile.icon}
                label={("label" in tile && tile.label) || t(tile.key)}
                hint={"hint" in tile ? tile.hint : undefined}
                primary={tile.key === "pay"}
                destructive={tile.key === "cancelBill"}
                disabled={busy || ("disabled" in tile && tile.disabled)}
                onClick={tile.onClick}
              />
            ))}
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
                labels={labels}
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
            {view === "transfer" && (
              <TransferBillForm
                bill={bill}
                tableName={tableName}
                targets={transferTargets}
                targetName={nameOf}
                onSubmit={(target) =>
                  void leaveTable(
                    () =>
                      mergeBill.mutateAsync({
                        billId: bill.id,
                        targetBillId: target.id,
                        targetVersion: target.version,
                        version: bill.version,
                      }),
                    "transferError",
                  )
                }
                busy={mergeBill.isPending}
              />
            )}
            {view === "merge" && table && (
              <LinkTablesForm
                table={table}
                tables={tables}
                openBills={openBills}
                businessId={businessId}
                onDone={finish}
              />
            )}
            {view === "separate" && table && group && (
              <UnlinkTablesForm
                tableId={table.id}
                group={group}
                bill={bill}
                tableNames={labels}
                businessId={businessId}
                onDone={finish}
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
  labels,
  onSubmit,
  busy,
}: {
  tables: Table[];
  labels: ReadonlyMap<string, string>;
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
              {labels.get(table.id) ?? table.name}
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
