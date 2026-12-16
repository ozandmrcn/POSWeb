/*
 * Payment callback status parsing (Web PLAN 4.3). Only the two backend
 * callback values are recognized; every other URL value is treated as an
 * ordinary payment-route visit and cannot affect access decisions.
 */
export type PaymentReturnStatus = "success" | "failed";

export function parsePaymentReturnStatus(
  value: string | null,
): PaymentReturnStatus | null {
  return value === "success" || value === "failed" ? value : null;
}
