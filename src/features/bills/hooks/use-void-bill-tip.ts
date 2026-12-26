/*
 * `POST /v1/bills/{billId}/tips/{tipId}/void` voids a previously added tip
 * (`BILLS_PAYMENT`). Requires an `Idempotency-Key` per void intent and
 * supports optional `If-Match`. A closed/cancelled bill or already-voided
 * tip answers `409`; a stale version answers `409 VERSION_CONFLICT`. On
 * success the bill detail cache is replaced with the returned bill.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Bill } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface VoidBillTipHookOptions {
  client?: ReturnType<typeof createAuthenticatedClient>;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface VoidBillTipInput {
  billId: string;
  tipId: string;
  reason: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function voidBillTipMutationOptions(
  options: VoidBillTipHookOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return {
    mutationKey: billKeys.tipVoid(options.businessId ?? null),
    mutationFn: ({
      billId,
      tipId,
      reason,
      version,
      idempotencyKey,
    }: VoidBillTipInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/tips/${tipId}/void`,
            { reason },
            {
              idempotencyKey: key,
              ifMatch: version,
            },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  };
}

export function useVoidBillTip(options: VoidBillTipHookOptions = {}) {
  const queryClient = useQueryClient();
  const { mutationKey, mutationFn } = voidBillTipMutationOptions(options);
  return useMutation({
    mutationKey,
    mutationFn,
    onSuccess: (data, variables) => {
      queryClient.setQueryData(
        billKeys.detail(options.businessId ?? null, variables.billId),
        data,
      );
    },
    // Also after a refusal: a conflict means the cached bill is old.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      }),
  });
}
