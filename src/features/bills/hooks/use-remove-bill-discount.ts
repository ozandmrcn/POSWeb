/*
 * Remove-bill-discount mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `DELETE /v1/bills/{billId}/discounts/{discountId}` removes a discount
 * from an open bill. It carries a required `Idempotency-Key` (generated
 * once per intent when the caller does not supply one) and an optional
 * `If-Match` with the bill version the caller last saw. A stale
 * version becomes a `409 VERSION_CONFLICT`; the hook only propagates
 * the error. On success the bill detail and the business bill list are
 * invalidated. It issues no tokens, so it calls the backend directly
 * with the session-authenticated client; as a mutation with both
 * replay keys it is replay-safe once after a refresh.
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
import { billKeys } from "../keys";

export interface RemoveBillDiscountOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface RemoveBillDiscountInput {
  billId: string;
  discountId: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function removeBillDiscountMutationOptions(
  options: RemoveBillDiscountOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.discount.remove(options.businessId ?? null),
    mutationFn: ({
      billId,
      discountId,
      version,
      idempotencyKey,
    }: RemoveBillDiscountInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.delete<Bill>(`/v1/bills/${billId}/discounts/${discountId}`, {
            idempotencyKey: key,
            ifMatch: version,
          }),
        { method: "DELETE", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useRemoveBillDiscount(options: RemoveBillDiscountOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...removeBillDiscountMutationOptions(options),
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
