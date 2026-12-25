/*
 * `PATCH /v1/bills/{billId}/order-phase` updates the open-order phase of an
 * open bill (`ORDERS_UPDATE`). It requires `If-Match` with the bill version
 * the caller last saw; a stale version answers `409 VERSION_CONFLICT`. A
 * closed or cancelled bill answers `409 BILL_NOT_OPEN`. On success the bill
 * caches take the returned bill. Bills are refetched after a refusal too, so
 * the next attempt starts from the current version.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { rememberOwnOrderPhase } from "@/features/requests/notifications";
import type { Bill, ListResponse } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface UpdateBillOrderPhaseOptions {
  client?: ReturnType<typeof createAuthenticatedClient>;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface UpdateBillOrderPhaseInput {
  billId: string;
  orderPhase: Bill["orderPhase"];
  version: number | string;
  idempotencyKey?: string;
}

export function updateBillOrderPhaseMutationOptions(
  options: UpdateBillOrderPhaseOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return {
    mutationKey: billKeys.orderPhase(options.businessId ?? null),
    mutationFn: ({
      billId,
      orderPhase,
      version,
      idempotencyKey,
    }: UpdateBillOrderPhaseInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      // Before sending: the broadcast can arrive ahead of the response.
      rememberOwnOrderPhase(billId, Number(version) + 1);
      return manager.withSessionRetry(
        () =>
          client.patch<Bill>(
            `/v1/bills/${billId}/order-phase`,
            { orderPhase },
            {
              idempotencyKey: key,
              ifMatch: version,
            },
          ),
        { method: "PATCH", idempotencyKey: key, ifMatch: version },
      );
    },
  };
}

export function useUpdateBillOrderPhase(
  options: UpdateBillOrderPhaseOptions = {},
) {
  const queryClient = useQueryClient();
  const { mutationKey, mutationFn } =
    updateBillOrderPhaseMutationOptions(options);
  return useMutation({
    mutationKey,
    mutationFn,
    onSuccess: (data, variables) => {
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
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      }),
  });
}
