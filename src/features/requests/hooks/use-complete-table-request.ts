/* Endpoint-specific owner/cashier complete hook for table requests. */
"use client";
import { useTableRequestAction } from "./use-table-request-action";
import type { TableRequestActionOptions } from "./use-table-request-action";
export function useCompleteTableRequest(
  options: Omit<TableRequestActionOptions, "action"> = {},
) {
  return useTableRequestAction({ ...options, action: "complete" });
}
