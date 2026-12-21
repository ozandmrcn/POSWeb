/* Endpoint-specific owner/cashier accept hook for table requests. */
"use client";
import { useTableRequestAction } from "./use-table-request-action";
import type { TableRequestActionOptions } from "./use-table-request-action";
export function useAcceptTableRequest(
  options: Omit<TableRequestActionOptions, "action"> = {},
) {
  return useTableRequestAction({ ...options, action: "accept" });
}
