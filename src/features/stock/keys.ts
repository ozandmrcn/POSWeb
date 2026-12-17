/*
 * Query key factory for stock (Web PLAN 3.1l, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation
 * and cache resets can match by prefix. `GET /v1/stock/movements` is
 * cursor-paginated; its list key carries `productId`, `limit` and `cursor`
 * normalized with a `null` default so pages and filters never collide.
 * Mutation keys carry only the slot plus the action: the product id and
 * adjustment body arrive with the mutation variables, not when the hook
 * is created.
 */

export interface StockMovementsParams {
  productId?: string;
  limit?: number;
  cursor?: string;
}

export const stockKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "stock"] as const,
  low: (businessId: string | null) =>
    [...stockKeys.all(businessId), "low"] as const,
  movements: (businessId: string | null, params: StockMovementsParams = {}) =>
    [
      ...stockKeys.all(businessId),
      "movements",
      params.productId ?? null,
      params.limit ?? null,
      params.cursor ?? null,
    ] as const,
  adjust: (businessId: string | null) =>
    [...stockKeys.all(businessId), "adjust"] as const,
};
