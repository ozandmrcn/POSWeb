/*
 * Cancel-bill mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `POST /v1/bills/{billId}/cancel` cancels an open bill with a required
 * reason. It carries a required `Idempotency-Key` (generated once per
 * intent when the caller does not supply one) and an optional `If-Match`
 * with the bill version the caller last saw. A stale version becomes a
 * `409 VERSION_CONFLICT`; the hook does not decide what to show, it
 * only propagates the error. On success the bill detail and the
 * business bill list are invalidated. It issues no tokens, so it calls
 * the backend directly with the session-authenticated client; as a
 * mutation with both replay keys it is replay-safe once after a refresh.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "@/features/tables/keys";
import { billKeys } from "../keys";

export interface CancelBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface CancelBillInput {
  billId: string;
  reason: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function cancelBillMutationOptions(options: CancelBillOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.cancel(options.businessId ?? null),
    mutationFn: ({
      billId,
      reason,
      version,
      idempotencyKey,
    }: CancelBillInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/cancel`,
            { reason },
            {
              idempotencyKey: key,
              ifMatch: version,
            },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useCancelBill(options: CancelBillOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...cancelBillMutationOptions(options),
    onSuccess: async (_data, variables) => {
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
