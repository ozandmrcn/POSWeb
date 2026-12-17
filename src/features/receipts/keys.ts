/*
 * Query key factory for receipts and fiscal records (Web PLAN 3.1n, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation
 * and cache resets can match by prefix. Mutation keys carry only the slot
 * plus the action: the bill id and receipt id arrive with the mutation
 * variables, not when the hook is created.
 *
 * Contract note: the committed OpenAPI snapshot defines receipt creation
 * kinds as `BILL_SUMMARY` | `PAYMENT_SLIP` (PLAN 3.1n also mentions
 * `KITCHEN_TICKET`, but that value is not present in the schema, so the
 * schema enum is the source of truth). The snapshot has no separate GET
 * endpoint for `/v1/bills/{billId}/fiscal-records`; fiscal records are a
 * field of `BillDto`, so only the POST (record) endpoint exists here.
 */

export interface ListReceiptsParams {
  /** Column width for plain-text rendering (32 or 42). */
  columns?: 32 | 42;
}

export const receiptKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "receipts"] as const,
  list: (businessId: string | null, billId: string) =>
    [...receiptKeys.all(businessId), "list", billId] as const,
  detail: (businessId: string | null, receiptId: string) =>
    [...receiptKeys.all(businessId), "detail", receiptId] as const,
  create: (businessId: string | null) =>
    [...receiptKeys.all(businessId), "create"] as const,
  reprint: (businessId: string | null) =>
    [...receiptKeys.all(businessId), "reprint"] as const,
  fiscal: (businessId: string | null, billId: string) =>
    [...receiptKeys.all(businessId), "fiscal", billId] as const,
  fiscalRecords: (businessId: string | null, billId: string) =>
    [...receiptKeys.all(businessId), "fiscalRecords", billId] as const,
};
