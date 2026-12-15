/*
 * Query key factory for tables (Web PLAN 3.1e, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation
 * and cache resets can match by prefix. The list endpoint uses cursor
 * pagination; its key carries every query parameter (cursor, limit and
 * the `isActive` filter) normalized with a `null` default, so two
 * different pages or filters can never collide in the cache. Detail keys
 * carry both the slot and the loaded id. Mutation keys carry only the
 * slot plus the action: the table id arrives with the mutation
 * variables, not when the hook is created, so it has no place in the key.
 */

/** Query parameters of `GET /v1/tables` (OpenAPI snapshot). */
export interface TableListParams {
  limit?: number;
  cursor?: string;
  isActive?: boolean;
}

export const tableKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "tables"] as const,
  list: (businessId: string | null, params: TableListParams = {}) =>
    [
      ...tableKeys.all(businessId),
      "list",
      params.cursor ?? null,
      params.limit ?? null,
      params.isActive ?? null,
    ] as const,
  detail: (businessId: string | null, tableId: string) =>
    [...tableKeys.all(businessId), "detail", tableId] as const,
  create: (businessId: string | null) =>
    [...tableKeys.all(businessId), "create"] as const,
  update: (businessId: string | null) =>
    [...tableKeys.all(businessId), "update"] as const,
  delete: (businessId: string | null) =>
    [...tableKeys.all(businessId), "delete"] as const,
};
