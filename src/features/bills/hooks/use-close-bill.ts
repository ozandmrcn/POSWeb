/*
 * Close-bill mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `POST /v1/bills/{billId}/close` closes a fully paid bill with a
 * optional legacy payment method. It carries a required `Idempotency-Key`
 * (generated once per intent when the caller does not supply one).
 * A `409 BILL_NOT_FULLY_PAID` carries the remaining total; the hook
 * only propagates the error. On success the bill detail and the
 * business bill list are invalidated. It issues no tokens, so it calls
 * the backend directly with the session-authenticated client; as a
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
import type { Bill } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "@/features/tables/keys";
import { billKeys } from "../keys";

export interface CloseBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface CloseBillInput {
  billId: string;
  paymentMethod?: "CASH" | "CARD";
  occurredAt?: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function closeBillMutationOptions(options: CloseBillOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.close(options.businessId ?? null),
    mutationFn: ({
      billId,
      paymentMethod,
      occurredAt,
      version,
      idempotencyKey,
    }: CloseBillInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/close`,
            {
              ...(paymentMethod ? { paymentMethod } : {}),
              occurredAt,
            },
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useCloseBill(options: CloseBillOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...closeBillMutationOptions(options),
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
