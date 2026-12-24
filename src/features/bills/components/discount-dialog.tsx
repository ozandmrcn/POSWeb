/*
 * Adds a discount to the open bill from the payment screen. The backend owns
 * the amount, the cashier limit and every refusal; this form only turns the
 * typed text into integer basis points or kurus. It must be rendered inside
 * the payment dialog: a sibling dialog would count as a click outside it.
 */
"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import type { Bill } from "@/lib/api/types";
import { parseKurus } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useApplyBillDiscount } from "../hooks/use-apply-bill-discount";

const KINDS = ["PERCENT", "FIXED"] as const;
type Kind = (typeof KINDS)[number];

const fieldClassName =
  "min-h-12 w-full min-w-0 rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Message key (PaymentWorkspace) for a refused discount change. */
export function discountErrorKey(
  error: unknown,
  fallback: "discount.applyError" | "discount.removeError",
) {
  if (!(error instanceof ApiError)) return fallback;
  switch (error.code) {
    case "DISCOUNT_LIMIT_EXCEEDED":
      return "discount.limitExceeded" as const;
    case "DISCOUNT_NOT_ALLOWED":
      return "discount.notAllowed" as const;
    case "CONFLICT":
      return "discount.belowPaid" as const;
    case "VERSION_CONFLICT":
      return "errors.versionConflict" as const;
    case "BILL_NOT_OPEN":
      return "errors.notOpen" as const;
    case "OUTSIDE_WORKING_HOURS":
      return "errors.outsideHours" as const;
    default:
      return error.status === 403 ? ("discount.denied" as const) : fallback;
  }
}

export function DiscountDialog({
  bill,
  businessId,
  onClose,
  onFailed,
}: {
  bill: Bill;
  businessId: string | null;
  onClose: () => void;
  /** Reloads the bill, so a conflict is followed by the latest amounts. */
  onFailed: () => void;
}) {
  const t = useTranslations("PaymentWorkspace");
  const apply = useApplyBillDiscount({ businessId });
  const [attempt] = useState(createReplayGuard);
  const [kind, setKind] = useState<Kind>("PERCENT");
  const [value, setValue] = useState("");
  const [itemId, setItemId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (apply.isPending) return;
    // Two decimals of a percentage are basis points, as lira are kurus.
    const parsed = parseKurus(value);
    if (!parsed || (kind === "PERCENT" && parsed > 10_000)) {
      setError(
        t(kind === "PERCENT" ? "discount.percentError" : "discount.fixedError"),
      );
      return;
    }
    if (!reason.trim()) {
      setError(t("discount.reasonError"));
      return;
    }
    setError(null);
    const body = {
      billId: bill.id,
      ...(itemId && { billItemId: itemId }),
      ...(kind === "PERCENT"
        ? { percentBasisPoints: parsed }
        : { amountKurus: parsed }),
      reason: reason.trim(),
    };
    try {
      await attempt(
        JSON.stringify(body),
        bill.version,
        (idempotencyKey, version) =>
          apply.mutateAsync({ ...body, idempotencyKey, version }),
      );
      onClose();
    } catch (failure) {
      setError(t(discountErrorKey(failure, "discount.applyError")));
      onFailed();
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !apply.isPending) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("discount.close")}
        dimParentDialog
        className="rounded-t-3xl md:rounded-3xl md:p-6"
      >
        <DialogHeader className="pr-12">
          <DialogTitle className="text-xl leading-tight font-semibold">
            {t("discount.add")}
          </DialogTitle>
          <DialogDescription className="text-base">
            {t("discount.body")}
          </DialogDescription>
        </DialogHeader>
        <form className="grid min-w-0 gap-4" onSubmit={submit} noValidate>
          {error && <Banner variant="error" title={error} />}
          <div
            role="group"
            aria-label={t("discount.kind")}
            className="grid grid-cols-2 gap-2"
          >
            {KINDS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={kind === option}
                onClick={() => setKind(option)}
                className={cn(
                  "min-h-12 rounded-2xl border px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  kind === option
                    ? "border-primary bg-primary/15"
                    : "bg-background",
                )}
              >
                {t(`discount.${option}`)}
              </button>
            ))}
          </div>
          <label className="grid gap-1 text-sm font-medium">
            {t(
              kind === "PERCENT"
                ? "discount.percentValue"
                : "discount.fixedValue",
            )}
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              inputMode="decimal"
              autoComplete="off"
              placeholder={kind === "PERCENT" ? "10" : "50"}
              className={fieldClassName}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            {t("discount.scope")}
            <select
              value={itemId}
              onChange={(event) => setItemId(event.target.value)}
              className={fieldClassName}
            >
              <option value="">{t("discount.wholeBill")}</option>
              {bill.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.quantity} × {item.productName}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            {t("discount.reason")}
            <input
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              autoComplete="off"
              className={fieldClassName}
            />
          </label>
          <Button type="submit" size="lg" disabled={apply.isPending}>
            {t(apply.isPending ? "discount.applying" : "discount.apply")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
