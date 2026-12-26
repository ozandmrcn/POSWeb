/* Guest error codes as keys of the `Guest.errors` messages. */
import { ApiError } from "@/lib/api/client";

const KEYS = new Set([
  "ORDERING_DISABLED",
  "BUSINESS_CLOSED",
  "PRODUCT_INACTIVE",
  "PRODUCT_SOLD_OUT",
  "TOO_MANY_OPEN_ORDERS",
  "RATE_LIMITED",
  "WAITER_CALLS_DISABLED",
  "WAITER_ALREADY_CALLED",
  "WAITER_CALL_TOO_SOON",
  "ONLINE_PAYMENTS_DISABLED",
  "ORDER_NOT_PAYABLE",
  "FEATURE_DISABLED",
  "NOT_FOUND",
]);

export function guestErrorKey(error: unknown): string {
  return error instanceof ApiError && KEYS.has(error.code)
    ? error.code
    : "generic";
}
