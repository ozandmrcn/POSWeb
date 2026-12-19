/*
 * Table-request contracts from backend commit 3ba71df.
 *
 * The committed web OpenAPI snapshot predates the backend's table-request
 * endpoints, so these aliases are kept in one feature boundary until the
 * snapshot can be regenerated from the backend Swagger document.
 */

export type TableRequestType = "SERVICE" | "ADD_ITEMS";
export type TableRequestStatus =
  "PENDING" | "ACCEPTED" | "COMPLETED" | "REJECTED" | "CANCELLED";

export interface TableRequestItem {
  productId?: string;
  barcode?: string;
  quantity: number;
}

export interface TableRequest {
  id: string;
  tableId: string;
  billId: string | null;
  type: TableRequestType;
  status: TableRequestStatus;
  note: string | null;
  items: TableRequestItem[] | null;
  createdByUserId: string;
  handledByUserId: string | null;
  rejectionReason: string | null;
  version: number;
  createdAt: string;
  acceptedAt: string | null;
  completedAt: string | null;
  rejectedAt: string | null;
  cancelledAt: string | null;
}

export interface ListTableRequestsResponse {
  data: TableRequest[];
  meta: { nextCursor: string | null; hasMore: boolean };
}

export interface CreateTableRequestInput {
  type: TableRequestType;
  tableId: string;
  billId?: string;
  note: string;
  items?: TableRequestItem[];
}

export type TableRequestAction = "accept" | "reject" | "complete" | "cancel";
