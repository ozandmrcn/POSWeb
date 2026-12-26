/*
 * Table-request contracts of backend Phases 29 to 46.
 *
 * The committed web OpenAPI snapshot is older than these endpoints, so the
 * shapes are declared in this feature until it can be regenerated.
 */
import type { Bill } from "@/lib/api/types";

export type TableRequestType = "SERVICE" | "ADD_ITEMS";
export type TableRequestStatus =
  | "PENDING"
  | "ACCEPTED"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED"
  /** A guest's call that nobody took in time. */
  | "EXPIRED";

/** Who asked: staff, or a customer. */
export type TableRequestSource =
  "STAFF" | "TABLE_CODE" | "KIOSK" | "PUBLIC_MENU";

export type WaiterCallReason = "ORDER" | "BILL" | "OTHER";

/** One line of a new order; never a price, the backend has it. */
export interface TableRequestItem {
  productId?: string;
  barcode?: string;
  quantity: number;
  note?: string;
}

/** A requested line as it is read back. */
export interface TableRequestLine {
  productId?: string | null;
  barcode?: string;
  productName?: string | null;
  quantity: number;
  note?: string | null;
  /** Only on orders of customers: the price they saw. */
  unitPriceKurus?: number;
}

export interface WaiterCallInfo {
  reason: WaiterCallReason;
  expiresAt?: string;
}

export interface TableRequest {
  id: string;
  tableId: string | null;
  billId: string | null;
  type: TableRequestType;
  status: TableRequestStatus;
  note: string | null;
  items: TableRequestLine[] | null;
  billType?: "DINE_IN" | "TAKEAWAY" | "COUNTER" | null;
  label?: string | null;
  source?: TableRequestSource;
  orderNumber?: number | null;
  onlinePaidKurus?: number;
  onlineAppliedKurus?: number;
  onlineRefundedKurus?: number;
  waiterCall?: WaiterCallInfo | null;
  createdByUserId: string | null;
  handledByUserId: string | null;
  rejectionReason: string | null;
  version: number;
  createdAt: string;
  acceptedAt: string | null;
  completedAt: string | null;
  rejectedAt: string | null;
  cancelledAt: string | null;
}

/** Accepting an order also answers the bill it went to. */
export type AcceptedTableRequest = TableRequest & { bill?: Bill };

export interface ListTableRequestsResponse {
  data: TableRequest[];
  meta: { nextCursor: string | null; hasMore: boolean };
}

export interface CreateTableRequestInput {
  type: TableRequestType;
  tableId?: string;
  billId?: string;
  billType?: "TAKEAWAY" | "COUNTER";
  label?: string;
  note?: string;
  items?: TableRequestItem[];
}

export type TableRequestAction = "accept" | "reject" | "complete" | "cancel";

/** What an online payment still owes the guest: paid, but not on the bill. */
export function refundDueKurus(request: TableRequest): number {
  return Math.max(
    0,
    (request.onlinePaidKurus ?? 0) -
      (request.onlineAppliedKurus ?? 0) -
      (request.onlineRefundedKurus ?? 0),
  );
}
