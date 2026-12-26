/*
 * Why the server refused a table request or an action on one, as
 * `RequestsPage` translation keys. The request stays as it was.
 */
import { ApiError } from "@/lib/api/client";

const KEYS: Record<string, string> = {
  ACCESS_READ_ONLY: "writeDenied",
  FORBIDDEN: "writeDenied",
  TABLE_REQUEST_FORBIDDEN: "writeDenied",
  PRODUCT_INACTIVE: "errors.productInactive",
  PRODUCT_SOLD_OUT: "errors.productSoldOut",
  BILL_NOT_OPEN: "errors.billNotOpen",
  TABLE_REQUEST_BILL_NOT_OPEN: "errors.billNotOpen",
  TABLE_OCCUPIED: "errors.tableOccupied",
  TABLE_INACTIVE: "errors.tableInactive",
  NOT_FOUND: "errors.notFound",
  TABLE_REQUEST_NOT_FOUND: "errors.notFound",
  VERSION_CONFLICT: "versionConflict",
  TABLE_REQUEST_VERSION_CONFLICT: "versionConflict",
  TABLE_REQUEST_INVALID_STATUS: "versionConflict",
  TABLE_REQUEST_ALREADY_HANDLED: "versionConflict",
  RATE_LIMITED: "errors.rateLimited",
};

export function requestErrorKey(error: unknown, fallback = "actionError") {
  return (error instanceof ApiError && KEYS[error.code]) || fallback;
}
