/*
 * Money display component (item 1.3). A thin server-safe wrapper around
 * formatMoney: feature screens pass integer kurus, the API currency and
 * the active locale, and always render the amount identically whether it
 * lands in a card, a table cell or the sticky bill total.
 */
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Money({
  amountKurus,
  currency,
  locale,
  className,
}: {
  amountKurus: number;
  currency: string;
  locale: string;
  className?: string;
}) {
  return (
    <span className={cn("text-base whitespace-nowrap", className)}>
      {formatMoney(amountKurus, currency, locale)}
    </span>
  );
}
