/*
 * Money formatting for API amounts (item 1.3). The backend sends integer
 * kurus, so this module is the one place that divides by 100, and only for
 * display via Intl.NumberFormat in the currency the API returned. Callers
 * pass the active locale and the API currency code; nothing here converts
 * or localizes the currency itself. Non-integer input throws instead of
 * silently rounding money.
 */
export function formatMoney(
  amountKurus: number,
  currency: string,
  locale: string,
): string {
  if (!Number.isInteger(amountKurus)) {
    throw new RangeError("Money amounts must be integer kurus.");
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amountKurus / 100);
}
