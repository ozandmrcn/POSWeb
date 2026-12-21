/* Query keys for tenant-scoped table requests. */

export interface TableRequestListParams {
  status?: string;
  type?: string;
  tableId?: string;
  billId?: string;
  limit?: number;
  cursor?: string;
}

export const requestKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "table-requests"] as const,
  list: (businessId: string | null, params: TableRequestListParams = {}) =>
    [
      ...requestKeys.all(businessId),
      "list",
      params.status ?? null,
      params.type ?? null,
      params.tableId ?? null,
      params.billId ?? null,
      params.limit ?? null,
      params.cursor ?? null,
    ] as const,
  detail: (businessId: string | null, requestId: string) =>
    [...requestKeys.all(businessId), "detail", requestId] as const,
  create: (businessId: string | null) =>
    [...requestKeys.all(businessId), "create"] as const,
  action: (businessId: string | null, action: string) =>
    [...requestKeys.all(businessId), action] as const,
};
