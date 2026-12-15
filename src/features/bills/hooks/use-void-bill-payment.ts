/*
 * Void-bill-payment mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `POST /v1/bills/{billId}/payments/{paymentId}/void` voids a recorded
 * payment part with a required reason. Voided payments never count
 * toward paid totals. It carries a required `Idempotency-Key`
 * (generated once per intent when the caller does not supply one) and
 * an optional `If-Match` with the bill version the caller last saw. A
 * stale version becomes a `409 VERSION_CONFLICT`; the hook only
 * propagates the error. On success the bill detail and the business
 * bill list are invalidated. It issues no tokens, so it calls the
 * backend directly with the session-authenticated client; as a
 * mutation with both replay keys it is replay-safe once after a
 * refresh.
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

export interface VoidBillPaymentOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface VoidBillPaymentInput {
  billId: string;
  paymentId: string;
  reason: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function voidBillPaymentMutationOptions(
  options: VoidBillPaymentOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.payment.void(options.businessId ?? null),
    mutationFn: ({
      billId,
      paymentId,
      reason,
      version,
      idempotencyKey,
    }: VoidBillPaymentInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/payments/${paymentId}/void`,
            {
              reason,
            },
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useVoidBillPayment(options: VoidBillPaymentOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...voidBillPaymentMutationOptions(options),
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
