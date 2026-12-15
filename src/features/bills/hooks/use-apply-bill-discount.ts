/*
 * Apply-bill-discount mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `POST /v1/bills/{billId}/discounts` discounts the whole bill or a
 * single line by percent basis points or a fixed kurus amount, with a
 * required reason. It carries a required `Idempotency-Key` (generated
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

export interface ApplyBillDiscountOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface ApplyBillDiscountInput {
  billId: string;
  billItemId?: string;
  percentBasisPoints?: number;
  amountKurus?: number;
  reason: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function applyBillDiscountMutationOptions(
  options: ApplyBillDiscountOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.discount.apply(options.businessId ?? null),
    mutationFn: ({
      billId,
      billItemId,
      percentBasisPoints,
      amountKurus,
      reason,
      version,
      idempotencyKey,
    }: ApplyBillDiscountInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/discounts`,
            {
              billItemId,
              percentBasisPoints,
              amountKurus,
              reason,
            },
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useApplyBillDiscount(options: ApplyBillDiscountOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...applyBillDiscountMutationOptions(options),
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
