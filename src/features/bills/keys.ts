/*
 * Query key factory for bills (Web PLAN 3.1f, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation
 * and cache resets can match by prefix. The list endpoint uses cursor
 * pagination; its list key carries every query parameter (cursor, limit,
 * status and tableId filter) normalized with a `null` default, so two
 * different pages or filters can never collide in the cache. Detail keys
 * carry both the slot and the loaded id. Mutation keys carry only the
 * slot plus the action: the bill id arrives with the mutation variables,
 * not when the hook is created, so it has no place in the key.
 */

export interface BillListParams {
  limit?: number;
  cursor?: string;
  status?: "OPEN" | "CLOSED" | "CANCELLED";
  tableId?: string;
  billType?: "DINE_IN" | "TAKEAWAY" | "COUNTER";
  fiscal?: "missing";
  from?: string;
  to?: string;
}

export const billKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "bills"] as const,
  list: (businessId: string | null, params: BillListParams = {}) =>
    [
      ...billKeys.all(businessId),
      "list",
      params.cursor ?? null,
      params.limit ?? null,
      params.status ?? null,
      params.tableId ?? null,
      params.billType ?? null,
      params.fiscal ?? null,
      params.from ?? null,
      params.to ?? null,
    ] as const,
  detail: (businessId: string | null, billId: string) =>
    [...billKeys.all(businessId), "detail", billId] as const,
  /*
   * Outside the "bills" prefix on purpose: the opener never changes, and every
   * saved order would otherwise ask for it again on each occupied table.
   */
  opener: (businessId: string | null, billId: string) =>
    ["business", businessId, "billOpeners", billId] as const,
  open: (businessId: string | null) =>
    [...billKeys.all(businessId), "open"] as const,
  addItem: (businessId: string | null) =>
    [...billKeys.all(businessId), "addItem"] as const,
  removeItem: (businessId: string | null) =>
    [...billKeys.all(businessId), "removeItem"] as const,
  bulkRemoveItems: (businessId: string | null) =>
    [...billKeys.all(businessId), "bulkRemoveItems"] as const,
  move: (businessId: string | null) =>
    [...billKeys.all(businessId), "move"] as const,
  merge: (businessId: string | null) =>
    [...billKeys.all(businessId), "merge"] as const,
  cancel: (businessId: string | null) =>
    [...billKeys.all(businessId), "cancel"] as const,
  close: (businessId: string | null) =>
    [...billKeys.all(businessId), "close"] as const,
  discount: {
    apply: (businessId: string | null) =>
      [...billKeys.all(businessId), "discount", "apply"] as const,
    remove: (businessId: string | null) =>
      [...billKeys.all(businessId), "discount", "remove"] as const,
  },
  payment: {
    record: (businessId: string | null) =>
      [...billKeys.all(businessId), "payment", "record"] as const,
    void: (businessId: string | null) =>
      [...billKeys.all(businessId), "payment", "void"] as const,
  },
  logs: (
    businessId: string | null,
    billId: string,
    params: { cursor?: string; limit?: number } = {},
  ) =>
    [
      ...billKeys.all(businessId),
      "logs",
      billId,
      params.cursor ?? null,
      params.limit ?? null,
    ] as const,
};
