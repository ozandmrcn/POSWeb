/*
 * Remove-bill-item mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `DELETE /v1/bills/{billId}/items/{itemId}` removes a line from an
 * open bill and answers 204 with no body. The `Idempotency-Key` is
 * optional; when the caller does not supply one the hook generates a
 * single key per intent. On success the bill detail and the business
 * bill list are invalidated. It issues no tokens, so it calls the
 * backend directly with the session-authenticated client; as a
 * mutation with an idempotency key it is replay-safe once after a
 * refresh.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface RemoveBillItemOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface RemoveBillItemInput {
  billId: string;
  itemId: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function removeBillItemMutationOptions(
  options: RemoveBillItemOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.removeItem(options.businessId ?? null),
    mutationFn: ({
      billId,
      itemId,
      version,
      idempotencyKey,
    }: RemoveBillItemInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.delete<void>(`/v1/bills/${billId}/items/${itemId}`, {
            idempotencyKey: key,
            ifMatch: version,
          }),
        { method: "DELETE", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useRemoveBillItem(options: RemoveBillItemOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...removeBillItemMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      });
      await queryClient.invalidateQueries({
        queryKey: billKeys.detail(options.businessId ?? null, variables.billId),
      });
    },
  });
}
