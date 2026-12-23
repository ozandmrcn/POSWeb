/* Message key (PaymentWorkspace) for a failed payment or close. */
import { ApiError } from "@/lib/api/client";

export function settleErrorKey(error: unknown) {
  if (!(error instanceof ApiError)) return "errors.unknown" as const;
  switch (error.code) {
    case "VERSION_CONFLICT":
      return "errors.versionConflict" as const;
    case "PAYMENT_EXCEEDS_REMAINING":
      return "errors.exceedsRemaining" as const;
    case "BILL_NOT_FULLY_PAID":
      return "errors.notFullyPaid" as const;
    case "BILL_NOT_OPEN":
      return "errors.notOpen" as const;
    case "OUTSIDE_WORKING_HOURS":
      return "errors.outsideHours" as const;
    default:
      return error.status === 403
        ? ("errors.denied" as const)
        : ("errors.unknown" as const);
  }
}
