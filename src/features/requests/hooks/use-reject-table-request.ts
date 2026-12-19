/* Endpoint-specific owner/cashier reject hook for table requests. */
"use client";
import { useTableRequestAction } from "./use-table-request-action";
import type { TableRequestActionOptions } from "./use-table-request-action";
export function useRejectTableRequest(
  options: Omit<TableRequestActionOptions, "action"> = {},
) {
  return useTableRequestAction({ ...options, action: "reject" });
}
