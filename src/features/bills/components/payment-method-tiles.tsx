/*
 * The payment methods the backend records, as large tiles. Shared by the
 * payment screen and quick pay so both offer the same choices in one order.
 */
"use client";

import { Banknote, CreditCard, Globe, Ticket, WalletCards } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { PAYMENT_METHODS, type PaymentMethod } from "../payment-draft";

const ICONS = {
  CASH: Banknote,
  CARD: CreditCard,
  MEAL_VOUCHER: Ticket,
  OTHER: WalletCards,
  // Recorded by the server only; never a tile to choose.
  ONLINE: Globe,
} as const;

/** The icon of a method, the same on the tiles and in the payment list. */
export function PaymentMethodIcon({
  method,
  className,
}: {
  method: PaymentMethod | "ONLINE";
  className?: string;
}) {
  const Icon = ICONS[method];
  return (
    <Icon
      aria-hidden="true"
      data-method-icon={method}
      className={cn("shrink-0 text-primary", className)}
    />
  );
}

export function PaymentMethodTiles({
  disabled,
  onSelect,
  className,
}: {
  disabled: boolean;
  onSelect: (method: PaymentMethod) => void;
  className?: string;
}) {
  const t = useTranslations("PaymentWorkspace");
  return (
    <div
      role="group"
      aria-label={t("methods")}
      className={cn("grid grid-cols-2 gap-2", className)}
    >
      {PAYMENT_METHODS.map((method) => (
        <button
          key={method}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(method)}
          className="flex min-h-20 min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border bg-background p-2 text-center text-base font-semibold transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 [@media(hover:hover)]:hover:border-primary/60 [@media(hover:hover)]:hover:bg-muted"
        >
          <PaymentMethodIcon method={method} className="size-7" />
          <span className="max-w-full break-words">
            {t(`method.${method}`)}
          </span>
        </button>
      ))}
    </div>
  );
}
