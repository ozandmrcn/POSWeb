/*
 * Tips on the payment screen (Web PLAN 23.2): the recorded tips with their
 * void action, and the keypad that replaces the payment methods while a tip is
 * typed. A tip never changes what the guest owes; every amount shown is the
 * backend's.
 */
"use client";

import { useState } from "react";
import { Delete, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import type { Bill, BillTip } from "@/lib/api/types";
import { parseKurus } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useAddBillTip } from "../hooks/use-add-bill-tip";
import { useVoidBillTip } from "../hooks/use-void-bill-tip";
import type { PaymentMethod } from "../payment-draft";

const METHODS: readonly PaymentMethod[] = [
  "CASH",
  "CARD",
  "MEAL_VOUCHER",
  "OTHER",
];
const AMOUNT = /^\d{0,7}([.,]\d{0,2})?$/;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"];
const keyClassName =
  "grid min-h-14 place-items-center rounded-xl border bg-background text-xl font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40";

/** Why the server refused a tip change (`PaymentWorkspace` keys). */
function tipErrorKey(error: unknown) {
  if (!(error instanceof ApiError)) return "tipError" as const;
  if (error.code === "VERSION_CONFLICT") return "tipConflict" as const;
  if (error.code === "BILL_NOT_OPEN") return "tipBillClosed" as const;
  return error.status === 403
    ? ("errors.denied" as const)
    : ("tipError" as const);
}

export function TipSummary({
  bill,
  businessId,
  money,
  disabled,
}: {
  bill: Bill;
  businessId: string | null;
  money: (kurus: number) => string;
  disabled: boolean;
}) {
  const t = useTranslations("PaymentWorkspace");
  const voidTip = useVoidBillTip({ businessId });
  const [voiding, setVoiding] = useState<BillTip | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const tips = (bill.tips ?? []).filter((tip) => !tip.voidedAt);
  if (tips.length === 0) return null;

  const methodName = (tip: BillTip) =>
    typeof tip.method === "string"
      ? t(`method.${tip.method as PaymentMethod}`)
      : t("tips.noMethod");

  const confirm = async () => {
    if (!voiding) return;
    setError(null);
    try {
      await voidTip.mutateAsync({
        billId: bill.id,
        tipId: voiding.id,
        reason: reason.trim(),
        version: bill.version,
      });
      setVoiding(null);
    } catch (failure) {
      setError(t(tipErrorKey(failure)));
    }
  };

  return (
    <div data-tips-summary="true" className="rounded-2xl bg-muted/40 p-3">
      <p className="flex items-baseline justify-between gap-3 text-sm font-medium">
        <span>{t("tips.title")}</span>
        <span className="tabular-nums">{money(bill.tipTotalKurus ?? 0)}</span>
      </p>
      <ul className="mt-1 grid gap-1 text-sm text-muted-foreground">
        {tips.map((tip) => (
          <li key={tip.id} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 break-words">
              {methodName(tip)}
            </span>
            <span className="tabular-nums">{money(tip.amountKurus)}</span>
            <button
              type="button"
              aria-label={t("tips.void", { amount: money(tip.amountKurus) })}
              disabled={disabled || bill.status !== "OPEN"}
              onClick={() => {
                setVoiding(tip);
                setReason("");
                setError(null);
              }}
              className="grid size-11 shrink-0 place-items-center rounded-xl text-destructive focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </li>
        ))}
      </ul>

      <Dialog
        open={voiding !== null}
        onOpenChange={(open) => {
          if (!open) setVoiding(null);
        }}
      >
        <DialogContent closeLabel={t("close")}>
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl leading-tight font-semibold">
              {t("tips.voidTitle")}
            </DialogTitle>
            <DialogDescription className="text-base">
              {voiding && money(voiding.amountKurus)}
            </DialogDescription>
          </DialogHeader>
          <label className="block text-sm font-medium">
            {t("tips.reason")}
            <textarea
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              className="mt-1 min-h-24 w-full rounded-2xl border bg-background px-3 py-3 text-base"
            />
          </label>
          {error && <Banner variant="error" title={error} />}
          <DialogFooter>
            <Button
              type="button"
              size="lg"
              variant="destructive"
              disabled={reason.trim() === "" || voidTip.isPending}
              onClick={() => void confirm()}
            >
              {t("tips.voidConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function TipEntry({
  bill,
  businessId,
  money,
  disabled,
  onClose,
}: {
  bill: Bill;
  businessId: string | null;
  money: (kurus: number) => string;
  disabled: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("PaymentWorkspace");
  const addTip = useAddBillTip({ businessId });
  const [entry, setEntry] = useState("");
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = disabled || addTip.isPending;
  const amountKurus = entry === "" ? null : parseKurus(entry);

  const type = (key: string) =>
    setEntry((current) => {
      const next = `${current}${key}`;
      return AMOUNT.test(next) ? next : current;
    });

  const add = async () => {
    if (!amountKurus) return;
    setError(null);
    try {
      await addTip.mutateAsync({
        billId: bill.id,
        amountKurus,
        ...(method && { method }),
        version: bill.version,
      });
      onClose();
    } catch (failure) {
      setError(t(tipErrorKey(failure)));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-muted-foreground">{t("tipAmount")}</span>
        <output
          data-tip-amount="true"
          className="text-2xl font-bold break-all tabular-nums"
        >
          {entry === "" ? money(0) : entry}
        </output>
      </p>
      <div
        role="group"
        aria-label={t("tips.method")}
        className="grid grid-cols-2 gap-2"
      >
        {METHODS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={method === value}
            disabled={busy}
            onClick={() => setMethod(method === value ? null : value)}
            className={cn(
              "min-h-11 min-w-0 rounded-xl border px-2 text-sm font-medium break-words focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40",
              method === value
                ? "bg-primary text-primary-foreground"
                : "bg-background",
            )}
          >
            {t(`method.${value}`)}
          </button>
        ))}
      </div>
      <div data-testid="tip-keypad" className="grid grid-cols-3 gap-1">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            onClick={() => type(key)}
            className={keyClassName}
          >
            {key}
          </button>
        ))}
        <button
          type="button"
          aria-label={t("tipBackspace")}
          disabled={busy}
          onClick={() => setEntry((current) => current.slice(0, -1))}
          className={keyClassName}
        >
          <Delete aria-hidden="true" className="size-6" />
        </button>
      </div>
      {error && <Banner variant="error" title={error} />}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="lg"
          className="min-h-12"
          disabled={busy || !amountKurus}
          onClick={() => void add()}
        >
          {addTip.isPending ? t("saving") : t("addTipConfirm")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="min-h-12"
          onClick={onClose}
        >
          {t("backToMethods")}
        </Button>
      </div>
    </div>
  );
}
