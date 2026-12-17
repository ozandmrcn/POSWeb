/*
 * Query key factory for invoices / e-Document requests (Web PLAN 3.1o,
 * decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation
 * and cache resets can match by prefix. Mutation keys carry only the slot
 * plus the action: the bill id and invoice id arrive with the mutation
 * variables, not when the hook is created.
 *
 * Contract note: `POST /v1/bills/{billId}/invoices` and the retry endpoint
 * answer `503 FEATURE_DISABLED` until backend Phase 14.0 configures an
 * e-Document integrator; the hooks surface that error instead of hiding it.
 */

export const invoiceKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "invoices"] as const,
  list: (businessId: string | null, billId: string) =>
    [...invoiceKeys.all(businessId), "list", billId] as const,
  detail: (businessId: string | null, invoiceId: string) =>
    [...invoiceKeys.all(businessId), "detail", invoiceId] as const,
  create: (businessId: string | null) =>
    [...invoiceKeys.all(businessId), "create"] as const,
  retry: (businessId: string | null, invoiceId: string) =>
    [...invoiceKeys.all(businessId), "retry", invoiceId] as const,
};
