/*
 * Bulk bill-item removal mutation. The backend removes every requested bill
 * line atomically, increments the bill version once, and returns the complete
 * server-owned BillDto. Keeping that response in the detail cache avoids
 * recomputing totals or briefly showing a partially removed bill.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import { createIdempotencyKey } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface BulkRemoveBillItemsOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface BulkRemoveBillItemsInput {
  billId: string;
  itemIds: string[];
  version: number | string;
  idempotencyKey?: string;
}

export function bulkRemoveBillItemsMutationOptions(
  options: BulkRemoveBillItemsOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.bulkRemoveItems(options.businessId ?? null),
    mutationFn: ({
      billId,
      itemIds,
      version,
      idempotencyKey,
    }: BulkRemoveBillItemsInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/items/bulk-remove`,
            { itemIds },
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useBulkRemoveBillItems(
  options: BulkRemoveBillItemsOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...bulkRemoveBillItemsMutationOptions(options),
    onSuccess: (bill, variables) => {
      queryClient.setQueryData(
        billKeys.detail(options.businessId ?? null, variables.billId),
        bill,
      );
      void queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
        predicate: (query) =>
          query.queryKey[1] === options.businessId &&
          query.queryKey[2] === "bills" &&
          query.queryKey[3] === "list",
      });
    },
  });
}
