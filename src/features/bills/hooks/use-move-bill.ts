/*
 * Move-bill mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `PATCH /v1/bills/{billId}/move` moves an open bill to another free,
 * active table. It carries an optional `Idempotency-Key` for safe
 * replay and an optional `If-Match` with the bill version the caller
 * last saw, so a stale version becomes a `409 VERSION_CONFLICT` that
 * the UI must surface instead of silently overwriting. On success the
 * bill detail and the business bill list are invalidated. It issues no
 * tokens, so it calls the backend directly with the
 * session-authenticated client; as a mutation with a version guard it
 * is replay-safe once after a refresh.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Bill, ListResponse } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "@/features/tables/keys";
import { billKeys } from "../keys";

export interface MoveBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface MoveBillInput {
  billId: string;
  tableId: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function moveBillMutationOptions(options: MoveBillOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.move(options.businessId ?? null),
    mutationFn: ({
      billId,
      tableId,
      version,
      idempotencyKey,
    }: MoveBillInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.patch<Bill>(
            `/v1/bills/${billId}/move`,
            { tableId },
            {
              idempotencyKey: key,
              ifMatch: version,
            },
          ),
        { method: "PATCH", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useMoveBill(options: MoveBillOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...moveBillMutationOptions(options),
    onSuccess: async (data, variables) => {
      // The move response is the authoritative bill snapshot. Seed both
      // active caches first so the table and detail change before refetches
      // finish; invalidation below still confirms the server state.
      queryClient.setQueryData(
        billKeys.detail(options.businessId ?? null, variables.billId),
        data,
      );
      queryClient.setQueriesData<ListResponse<Bill>>(
        { queryKey: billKeys.all(options.businessId ?? null) },
        (current) =>
          current && Array.isArray(current.data)
            ? {
                ...current,
                data: current.data.map((bill) =>
                  bill.id === data.id ? data : bill,
                ),
              }
            : current,
      );
      await queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      });
      // Table rows name their open bill, and a shared bill that ends also
      // ends its table group.
      await queryClient.invalidateQueries({
        queryKey: tableKeys.all(options.businessId ?? null),
      });
      await queryClient.invalidateQueries({
        queryKey: billKeys.detail(options.businessId ?? null, variables.billId),
      });
    },
  });
}
