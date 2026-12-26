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
  /** "all" is the complete list, read page by page. */
  limit?: number | "all";
  cursor?: string;
  isActive?: boolean;
}

/** Filters of `GET /v1/table-activity`; the cursor is the page parameter. */
export interface TableActivityParams {
  from?: string;
  to?: string;
  tableId?: string;
  actorUserId?: string;
  limit?: number;
}

/** Everything the unlink preview depends on. */
export interface UnlinkPreviewParams {
  groupId: string;
  groupVersion: number;
  billVersion: number | null;
  keepTableId: string;
}

/** Areas (`/v1/table-areas`); assigning tables also changes `tableKeys`. */
export const tableAreaKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "table-areas"] as const,
  list: (businessId: string | null) =>
    [...tableAreaKeys.all(businessId), "list"] as const,
  create: (businessId: string | null) =>
    [...tableAreaKeys.all(businessId), "create"] as const,
  update: (businessId: string | null) =>
    [...tableAreaKeys.all(businessId), "update"] as const,
  delete: (businessId: string | null) =>
    [...tableAreaKeys.all(businessId), "delete"] as const,
  reorder: (businessId: string | null) =>
    [...tableAreaKeys.all(businessId), "reorder"] as const,
  assign: (businessId: string | null) =>
    [...tableAreaKeys.all(businessId), "assign"] as const,
};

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
  activity: (businessId: string | null, params: TableActivityParams = {}) =>
    [
      ...tableKeys.all(businessId),
      "activity",
      params.from ?? null,
      params.to ?? null,
      params.tableId ?? null,
      params.actorUserId ?? null,
      params.limit ?? null,
    ] as const,
  unlinkPreview: (businessId: string | null, params: UnlinkPreviewParams) =>
    [
      ...tableKeys.all(businessId),
      "unlinkPreview",
      params.groupId,
      params.groupVersion,
      params.billVersion,
      params.keepTableId,
    ] as const,
  link: (businessId: string | null) =>
    [...tableKeys.all(businessId), "link"] as const,
  unlink: (businessId: string | null) =>
    [...tableKeys.all(businessId), "unlink"] as const,
  create: (businessId: string | null) =>
    [...tableKeys.all(businessId), "create"] as const,
  update: (businessId: string | null) =>
    [...tableKeys.all(businessId), "update"] as const,
  delete: (businessId: string | null) =>
    [...tableKeys.all(businessId), "delete"] as const,
  reorder: (businessId: string | null) =>
    [...tableKeys.all(businessId), "reorder"] as const,
};
