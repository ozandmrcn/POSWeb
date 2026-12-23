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

/**
 * Convert a lira text input (for example "5.00" or "5,00") into integer
 * kurus without floating-point errors. Returns `null` when the input is not a
 * valid non-negative amount with up to two decimals. This is a UX hint only;
 * the authoritative amount is always the server's answer.
 */
export function parseKurus(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const amount = Number(`${whole}${fraction.padEnd(2, "0")}`);
  return Number.isSafeInteger(amount) ? amount : null;
}
