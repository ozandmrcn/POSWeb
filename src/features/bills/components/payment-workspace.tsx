/*
 * Payment screen of one table or sale, tablet first: products on the left, amounts and
 * keypad in the middle, payment methods on the right. In tablet portrait the
 * methods move under the keypad; on phones everything is one column.
 *
 * Taps only build a local draft (payment-draft.ts). A payment exists after one
 * of the footer buttons, so closing the screen records nothing. The same
 * component is a dialog when opened from the app and a full page after a
 * reload of `/tables/{id}/pay` (intercepted route, see tables/layout.tsx).
 *
 * Discounts are the exception: they change the bill at once, because every
 * amount on this screen follows from the total the backend returns. They wait
 * while payments are prepared, whose amounts would no longer fit.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, CircleCheck, Minus, Percent, Plus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMe } from "@/features/auth/hooks/use-me";
import { ReceiptPrintSheet } from "@/features/receipts/components/receipt-print-sheet";
import { useLocalLauncherSettings } from "@/features/settings/hooks/use-local-launcher-settings";
import { mayUser } from "@/features/permissions/may-user";
import { LinkedTableNames } from "@/features/tables/components/linked-table-names";
import { useFloorArea } from "@/features/tables/hooks/use-floor-area";
import { useOrderTarget } from "@/features/tables/hooks/use-order-target";
import { parseOrderTarget } from "@/features/tables/order-target";
import { useRouter } from "@/i18n/navigation";
import { createIdempotencyKey } from "@/lib/api/client";
import type { Receipt } from "@/lib/api/types";
import { formatMoney, parseKurus } from "@/lib/money";
import { useSessionState } from "@/lib/session/use-session-state";
import { cn } from "@/lib/utils";
import { billOpenerName } from "../bill-display";
import { useRemoveBillDiscount } from "../hooks/use-remove-bill-discount";
import { billKeys } from "../keys";
import { useSettleBill, type SettleBillResult } from "../hooks/use-settle-bill";
import {
  EMPTY_PAYMENT_DRAFT,
  addPayment,
  buildPayableLines,
  draftedChangeKurus,
  draftedKurus,
  dueKurus,
  openUnits,
  paidLineIds,
  removePayment,
  setMark,
  setSplit,
  type PaymentDraft,
  type PaymentMethod,
} from "../payment-draft";
import { settleErrorKey } from "../settle-error";
import { useAddBillTip } from "../hooks/use-add-bill-tip";
import { DiscountDialog, discountErrorKey } from "./discount-dialog";
import { PaymentKeypad } from "./payment-keypad";
import { PaymentMethodIcon, PaymentMethodTiles } from "./payment-method-tiles";

const columnClassName =
  "flex min-h-0 min-w-0 flex-col gap-3 rounded-3xl border bg-card p-3";
const smallButtonClassName =
  "grid size-11 shrink-0 place-items-center rounded-xl border bg-card transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 [@media(hover:hover)]:hover:bg-muted";

export function PaymentWorkspace({
  tableId,
  variant,
}: {
  /** Route id: a table, or a sale without one (see tables/order-target.ts). */
  tableId: string;
  variant: "dialog" | "page";
}) {
  const t = useTranslations("PaymentWorkspace");
  const locale = useLocale();
  const router = useRouter();
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const enabled = signedIn && Boolean(businessId);
  const { withArea } = useFloorArea();
  const { receiptActions, discounts } = useLocalLauncherSettings();
  const target = useOrderTarget(parseOrderTarget(tableId), {
    businessId,
    enabled,
  });
  const queryClient = useQueryClient();
  const removeDiscount = useRemoveBillDiscount({ businessId });
  const settle = useSettleBill({ businessId });

  const [draft, setDraft] = useState(EMPTY_PAYMENT_DRAFT);
  const [history, setHistory] = useState<readonly PaymentDraft[]>([]);
  const [entry, setEntry] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [result, setResult] = useState<SettleBillResult | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const [tipEntry, setTipEntry] = useState("");
  const addTip = useAddBillTip({ businessId });

  // Closing removes the bill from the list before the closing screen shows.
  const bill = target.bill ?? settle.variables?.bill ?? null;
  const opener = billOpenerName(bill);
  const lines = useMemo(() => (bill ? buildPayableLines(bill) : []), [bill]);
  const paidIds = useMemo(
    () => (bill ? paidLineIds(bill, lines) : new Set<string>()),
    [bill, lines],
  );

  const saving = settle.isPending || removeDiscount.isPending;
  const dirty = draft.payments.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const leave = () => {
    // The page can stay mounted in the background; drop what was given up.
    setDraft(EMPTY_PAYMENT_DRAFT);
    setHistory([]);
    setEntry("");
    setConfirmLeave(false);
    if (result?.bill.status === "CLOSED") router.replace(withArea("/tables"));
    else if (variant === "dialog") router.back();
    else router.replace(withArea(`/tables/${tableId}/order`));
  };
  const requestLeave = () => {
    if (saving) return;
    // Cash may already be in the drawer: do not drop unsaved parts silently.
    if (dirty) setConfirmLeave(true);
    else leave();
  };

  const allowed =
    me.data?.businessStatus === "ACTIVE" && mayUser(me.data, "BILLS_PAYMENT");
  const money = (kurus: number) =>
    formatMoney(kurus, bill?.currency ?? "TRY", locale);

  const left = Math.max(
    (bill?.remainingTotalKurus ?? 0) - draftedKurus(draft),
    0,
  );
  // Cash the guest left on the bill, which the backend lowers with new items,
  // and the change of the payments prepared here.
  const changeKurus =
    (bill?.unappliedPaymentKurus ?? 0) + draftedChangeKurus(draft);
  const due = dueKurus(
    draft,
    lines.filter((line) => !paidIds.has(line.id)),
    left,
  );
  const typed = entry === "" ? null : parseKurus(entry);
  const canClose = Boolean(bill && bill.items.length > 0) && left === 0;

  const change = (next: PaymentDraft) => {
    setHistory((past) => [...past, draft]);
    setDraft(next);
    setEntry("");
    setError(null);
  };
  const undo = () => {
    if (entry !== "") {
      setEntry("");
      return;
    }
    const previous = history.at(-1);
    if (!previous) return;
    setHistory(history.slice(0, -1));
    setDraft(previous);
    setError(null);
  };

  const pay = (method: PaymentMethod) => {
    const next = addPayment(draft, {
      id: createIdempotencyKey(),
      method,
      dueKurus: due,
      typedKurus: typed,
    });
    if (next) change(next);
    else setError(t("amountTooHigh", { amount: money(due) }));
  };

  const submit = async (options: { close: boolean; print: boolean }) => {
    if (!bill || saving) return;
    setError(null);
    // Undo must not bring back a payment that is recorded from here on.
    setHistory([]);
    try {
      const settled = await settle.mutateAsync({
        bill,
        payments: draft.payments,
        ...options,
        onRecorded: (id) => setDraft((current) => removePayment(current, id)),
      });
      setDraft(EMPTY_PAYMENT_DRAFT);
      setResult(settled);
      if (settled.receipt) setReceipt(settled.receipt);
      if (options.print) return;
      if (options.close) router.replace(withArea("/tables"));
      else if (variant === "dialog") router.back();
      else router.replace(withArea(`/tables/${tableId}/order`));
    } catch (failure) {
      setError(t(settleErrorKey(failure)));
    }
  };

  const reloadBill = () =>
    void queryClient.invalidateQueries({ queryKey: billKeys.all(businessId) });
  const dropDiscount = async (discountId: string) => {
    if (!bill || saving) return;
    setError(null);
    try {
      await removeDiscount.mutateAsync({
        billId: bill.id,
        discountId,
        version: bill.version,
      });
    } catch (failure) {
      setError(t(discountErrorKey(failure, "discount.removeError")));
      reloadBill();
    }
  };

  const activePayments = (bill?.payments ?? []).filter(
    (payment) => !payment.voidedAt,
  );

  let body;
  if (result) {
    body = (
      <div className="grid flex-1 place-items-center p-6 text-center">
        <div className="grid max-w-md justify-items-center gap-3">
          <CircleCheck aria-hidden="true" className="size-14 text-primary" />
          <p role="status" className="text-2xl font-semibold">
            {result.bill.status !== "CLOSED"
              ? t("saved")
              : target.table
                ? t("closed")
                : t("closedSale")}
          </p>
          {result.receiptFailed && (
            <Banner variant="error" title={t("receiptFailed")} />
          )}
          <Button type="button" size="lg" className="min-w-40" onClick={leave}>
            {t("done")}
          </Button>
        </div>
      </div>
    );
  } else if (me.isError || target.isError) {
    body = <Banner variant="error" title={t("loadError")} className="m-4" />;
  } else if (!me.data || !target.isReady) {
    body = <PosOsLoader label={t("loading")} />;
  } else if (!allowed) {
    body = (
      <Banner variant="warning" title={t("errors.denied")} className="m-4" />
    );
  } else if (!bill || bill.items.length === 0) {
    body = <Banner variant="info" title={t("noBill")} className="m-4" />;
  } else {
    body = (
      <>
        <div className="pos-os-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          <div className="grid grid-cols-1 min-w-0 gap-3 md:h-full md:min-h-[36rem] md:grid-cols-2 md:grid-rows-[minmax(0,1fr)_auto] lg:min-h-[28rem] lg:grid-cols-3 lg:grid-rows-1">
            <section
              aria-label={t("products")}
              className={cn(columnClassName, "md:row-span-2 lg:row-span-1")}
            >
              <h2 className="text-lg font-semibold">{t("products")}</h2>
              <p className="text-sm text-muted-foreground">
                {t("productsHint")}
              </p>
              <ul className="pos-os-scrollbar grid min-h-0 content-start gap-2 md:flex-1 md:overflow-y-auto">
                {lines.map((line) => {
                  const paid = paidIds.has(line.id);
                  const open = paid || left === 0 ? 0 : openUnits(draft, line);
                  const marked = draft.marks[line.id] ?? 0;
                  return (
                    <li
                      key={line.id}
                      className={cn(
                        "min-w-0 rounded-2xl border bg-background",
                        marked > 0 && "border-primary bg-primary/10",
                        open === 0 && "opacity-60",
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={marked > 0}
                        disabled={saving || open === 0}
                        onClick={() =>
                          change(setMark(draft, line, marked > 0 ? 0 : open))
                        }
                        className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl px-3 py-2 text-left text-base focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-full border",
                            (marked > 0 || open === 0) &&
                              "border-primary bg-primary text-primary-foreground",
                          )}
                        >
                          {(marked > 0 || open === 0) && (
                            <Check className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold break-words">
                            {line.quantity} × {line.name}
                          </span>
                          <span className="block text-sm break-words text-muted-foreground">
                            {paid
                              ? t("paidLine")
                              : open === 0
                                ? t("covered")
                                : open < line.quantity
                                  ? t("unitsLeft", { count: open })
                                  : line.note}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {money(line.shareKurus)}
                        </span>
                      </button>
                      {marked > 0 && open > 1 && (
                        <div className="flex items-center gap-2 px-3 pb-3">
                          <button
                            type="button"
                            aria-label={t("fewer", { name: line.name })}
                            disabled={saving}
                            onClick={() =>
                              change(setMark(draft, line, marked - 1))
                            }
                            className={smallButtonClassName}
                          >
                            <Minus aria-hidden="true" className="size-5" />
                          </button>
                          <span className="min-w-14 text-center font-semibold tabular-nums">
                            {marked} / {open}
                          </span>
                          <button
                            type="button"
                            aria-label={t("more", { name: line.name })}
                            disabled={saving || marked >= open}
                            onClick={() =>
                              change(setMark(draft, line, marked + 1))
                            }
                            className={smallButtonClassName}
                          >
                            <Plus aria-hidden="true" className="size-5" />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section
              aria-label={t("amounts")}
              className={cn(
                columnClassName,
                // Low desktop windows: room for the split line, no scrolling.
                "md:[@media(max-height:46rem)]:gap-1.5 md:[@media(max-height:46rem)]:p-2",
              )}
            >
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h2 className="text-lg font-semibold">{t("total")}</h2>
                {discounts && (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 rounded-xl px-3 text-base"
                    disabled={saving || dirty || left === 0}
                    title={dirty ? t("discount.paymentsFirst") : undefined}
                    onClick={() => setDiscountOpen(true)}
                  >
                    <Percent aria-hidden="true" className="size-4" />
                    {t("discount.add")}
                  </Button>
                )}
                <span className="text-lg font-semibold tabular-nums">
                  {money(bill.totalKurus)}
                </span>
              </div>
              {bill.tips && bill.tips.length > 0 && (
                <div
                  data-tips-summary="true"
                  className="rounded-2xl bg-muted/40 p-3"
                >
                  <p className="flex items-baseline justify-between gap-3 text-sm font-medium">
                    <span>{t("tips.title")}</span>
                    <span className="tabular-nums">
                      {money(bill.tipTotalKurus ?? 0)}
                    </span>
                  </p>
                  <ul className="mt-1 grid gap-1 text-sm text-muted-foreground">
                    {bill.tips
                      .filter((tip) => !tip.voidedAt)
                      .map((tip) => (
                        <li key={tip.id} className="flex justify-between gap-2">
                          <span>{t(`method.${tip.method ?? "OTHER"}`)}</span>
                          <span className="tabular-nums">
                            {money(tip.amountKurus)}
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
              <ul className="pos-os-scrollbar grid min-h-0 content-start gap-2 md:min-h-12 md:flex-1 md:overflow-y-auto">
                {bill.discounts.map((discount) => (
                  <li
                    key={discount.id}
                    data-bill-discount={discount.kind}
                    className="flex min-h-12 items-center gap-2 rounded-xl bg-status-free/10 pl-3 text-base"
                  >
                    <Percent aria-hidden="true" className="size-5 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {t("discount.title")}
                      </span>
                      <span className="block text-sm break-words text-muted-foreground">
                        {discount.reason}
                      </span>
                    </span>
                    <span className="pr-3 font-semibold tabular-nums">
                      −{money(discount.appliedAmountKurus)}
                    </span>
                    {/* The device setting hides the tools, never the amount. */}
                    {discounts && (
                      <button
                        type="button"
                        aria-label={t("discount.remove", {
                          reason: discount.reason,
                        })}
                        disabled={saving || dirty}
                        onClick={() => void dropDiscount(discount.id)}
                        className="grid size-11 shrink-0 place-items-center rounded-xl text-destructive focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
                      >
                        <X aria-hidden="true" className="size-5" />
                      </button>
                    )}
                  </li>
                ))}
                {activePayments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-muted px-3 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <PaymentMethodIcon
                        method={payment.method}
                        className="size-5"
                      />
                      {t(`method.${payment.method}`)} · {t("recorded")}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {money(payment.amountKurus)}
                    </span>
                  </li>
                ))}
                {draft.payments.map((payment) => (
                  <li
                    key={payment.id}
                    data-draft-payment={payment.method}
                    className="flex min-h-12 items-center gap-2 rounded-xl border border-primary/60 pl-3 text-base"
                  >
                    <PaymentMethodIcon
                      method={payment.method}
                      className="size-6"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {t(`method.${payment.method}`)}
                      </span>
                      {payment.tenderedKurus !== null && (
                        <span className="block text-sm text-muted-foreground">
                          {t("changeDue", {
                            tendered: money(payment.tenderedKurus),
                            change: money(
                              payment.tenderedKurus - payment.amountKurus,
                            ),
                          })}
                        </span>
                      )}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {money(payment.amountKurus)}
                    </span>
                    <button
                      type="button"
                      aria-label={t("removePayment", {
                        method: t(`method.${payment.method}`),
                      })}
                      disabled={saving}
                      onClick={() => change(removePayment(draft, payment.id))}
                      className="grid size-11 shrink-0 place-items-center rounded-xl text-destructive focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <X aria-hidden="true" className="size-5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="border-t pt-2">
                <p className="flex items-baseline justify-between gap-3 text-base text-muted-foreground">
                  {t("left")}
                  <span className="font-semibold tabular-nums">
                    {money(left)}
                  </span>
                </p>
                {changeKurus > 0 && (
                  <p
                    data-change-credit="true"
                    className="flex items-baseline justify-between gap-3 text-base font-semibold text-status-free"
                  >
                    {t("change")}
                    <span className="tabular-nums">{money(changeKurus)}</span>
                  </p>
                )}
                <p className="flex items-baseline justify-between gap-3 text-lg font-semibold">
                  {t("toPay")}
                  <output
                    data-to-pay="true"
                    className="text-2xl font-bold break-all tabular-nums"
                  >
                    {entry === "" ? money(due) : entry}
                  </output>
                </p>
              </div>
              <PaymentKeypad
                entry={entry}
                onEntry={(next) => {
                  setEntry(next);
                  setError(null);
                }}
                split={draft.split}
                onSplit={(people) => change(setSplit(draft, people))}
                onAll={() => change(setSplit(draft, null))}
                canUndo={entry !== "" || history.length > 0}
                onUndo={undo}
                disabled={saving}
              />
            </section>

            <section
              aria-label={t("methods")}
              className={cn(columnClassName, "lg:content-start")}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{t("methods")}</h2>
                {!tipOpen && bill && bill.status === "OPEN" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="min-h-12"
                    onClick={() => {
                      setTipOpen(true);
                      setTipEntry("");
                      setError(null);
                    }}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    {t("addTip")}
                  </Button>
                )}
              </div>
              {tipOpen ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-muted-foreground">
                    {t("tipAmount")}
                  </p>
                  <output
                    data-tip-amount="true"
                    className="text-2xl font-bold tabular-nums"
                  >
                    {tipEntry === "" ? money(0) : tipEntry}
                  </output>
                  <div
                    data-testid="tip-keypad"
                    className="grid grid-cols-3 gap-1"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        disabled={saving || addTip.isPending}
                        onClick={() =>
                          setTipEntry((current) => {
                            const next = `${current}${digit}`;
                            return /^\d{0,7}([.,]\d{0,2})?$/.test(next)
                              ? next
                              : current;
                          })
                        }
                        className="grid min-h-14 place-items-center rounded-xl bg-background text-lg font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={saving || addTip.isPending}
                      onClick={() =>
                        setTipEntry((current) => current.slice(0, -1))
                      }
                      className="grid min-h-14 place-items-center rounded-xl bg-muted text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
                    >
                      {t("tipBackspace")}
                    </button>
                    <button
                      type="button"
                      disabled={saving || addTip.isPending}
                      onClick={() =>
                        setTipEntry((current) =>
                          /^\d{0,7}([.,]\d{0,2})?$/.test(`${current}.`)
                            ? `${current}.`
                            : current,
                        )
                      }
                      className="grid min-h-14 place-items-center rounded-xl bg-muted text-lg font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
                    >
                      .
                    </button>
                    <button
                      type="button"
                      disabled={saving || addTip.isPending}
                      onClick={() => setTipEntry("")}
                      className="grid min-h-14 place-items-center rounded-xl bg-muted text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
                    >
                      {t("tipClear")}
                    </button>
                  </div>
                  {error && <Banner variant="error" title={error} />}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="lg"
                      className="min-h-12"
                      disabled={
                        saving ||
                        addTip.isPending ||
                        parseKurus(tipEntry) === null ||
                        parseKurus(tipEntry) === 0
                      }
                      onClick={() => {
                        const amountKurus = parseKurus(tipEntry);
                        if (amountKurus === null || bill === null) return;
                        setError(null);
                        addTip
                          .mutateAsync({
                            billId: bill.id,
                            amountKurus,
                            version: bill.version,
                          })
                          .then(() => {
                            setTipOpen(false);
                            setTipEntry("");
                          })
                          .catch(() => setError(t("tipError")));
                      }}
                    >
                      {addTip.isPending ? t("saving") : t("addTipConfirm")}
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      className="min-h-12"
                      onClick={() => {
                        setTipOpen(false);
                        setTipEntry("");
                      }}
                    >
                      {t("backToMethods")}
                    </Button>
                  </div>
                </div>
              ) : (
                <PaymentMethodTiles
                  disabled={saving || left === 0}
                  onSelect={pay}
                  className="lg:auto-rows-[7rem]"
                />
              )}
            </section>
          </div>
        </div>

        <footer className="grid shrink-0 gap-2 border-t bg-card px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
          {error && <Banner variant="error" title={error} />}
          <div className="grid grid-cols-2 gap-2 md:flex md:justify-end">
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="h-auto min-h-12 whitespace-normal"
              disabled={saving || !dirty}
              onClick={() => void submit({ close: false, print: false })}
            >
              {saving ? t("saving") : t("save")}
            </Button>
            {receiptActions && (
              <>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="h-auto min-h-12 whitespace-normal"
                  disabled={saving || !dirty}
                  onClick={() => void submit({ close: false, print: true })}
                >
                  {t("payPrint")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="h-auto min-h-12 whitespace-normal"
                  disabled={saving || !canClose}
                  onClick={() => void submit({ close: true, print: true })}
                >
                  {t("payPrintClose")}
                </Button>
              </>
            )}
            <Button
              type="button"
              size="lg"
              className="h-auto min-h-12 whitespace-normal md:px-8"
              disabled={saving || !canClose}
              onClick={() => void submit({ close: true, print: false })}
            >
              {t("payClose")}
            </Button>
          </div>
        </footer>
        {discountOpen && (
          <DiscountDialog
            bill={bill}
            businessId={businessId}
            onClose={() => setDiscountOpen(false)}
            onFailed={reloadBill}
          />
        )}
      </>
    );
  }

  const name = target.name || t("title");
  const title = target.table?.group ? <LinkedTableNames name={name} /> : name;
  const subtitle = opener ? t("openedBy", { name: opener }) : t("title");
  const closeButton = (
    <Button
      type="button"
      size="icon-lg"
      variant="outline"
      className="rounded-2xl"
      aria-label={t("close")}
      disabled={saving}
      onClick={requestLeave}
    >
      <X aria-hidden="true" className="size-6" />
    </Button>
  );
  const headerClassName =
    "flex shrink-0 items-center justify-between gap-3 px-4 py-3";

  return (
    <>
      {variant === "dialog" ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) requestLeave();
          }}
        >
          <DialogContent
            closeLabel={t("close")}
            showCloseButton={false}
            data-payment-workspace="dialog"
            className="flex h-dvh max-h-dvh flex-col gap-0 overflow-hidden rounded-none p-0 pt-cutout md:h-[94dvh] md:max-h-[94dvh] md:[@media(max-height:46rem)]:h-[98dvh] md:[@media(max-height:46rem)]:max-h-[98dvh] md:w-[96vw] md:max-w-[84rem] md:rounded-3xl md:p-0"
          >
            <header className={headerClassName}>
              <div className="min-w-0">
                <DialogTitle className="truncate text-xl leading-tight font-semibold">
                  {title}
                </DialogTitle>
                <DialogDescription className="truncate">
                  {subtitle}
                </DialogDescription>
              </div>
              {closeButton}
            </header>
            {body}
          </DialogContent>
        </Dialog>
      ) : (
        // Above the floating dock (z-40), which comes later in the page and
        // would otherwise cover the footer buttons.
        <main
          data-payment-workspace="page"
          className="fixed inset-0 z-50 flex min-w-0 flex-col bg-background pt-cutout px-cutout"
        >
          <header className={headerClassName}>
            <div className="min-w-0">
              <h1 className="truncate text-xl leading-tight font-semibold">
                {title}
              </h1>
              <p className="truncate text-sm text-muted-foreground">
                {subtitle}
              </p>
            </div>
            {closeButton}
          </header>
          {body}
        </main>
      )}

      <Dialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <DialogContent closeLabel={t("close")}>
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl leading-tight font-semibold">
              {t("leaveTitle")}
            </DialogTitle>
            <DialogDescription className="text-base">
              {t("leaveBody")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              size="lg"
              variant="destructive"
              onClick={leave}
            >
              {t("leaveDiscard")}
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => setConfirmLeave(false)}
            >
              {t("leaveStay")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ReceiptPrintSheet receipt={receipt} />
    </>
  );
}
