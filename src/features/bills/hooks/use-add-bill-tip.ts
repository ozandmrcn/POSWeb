/*
 * `POST /v1/bills/{billId}/tips` adds a tip to an open bill (`BILLS_PAYMENT`).
 * It requires an `Idempotency-Key` per tip intent and supports an optional
 * `If-Match` for optimistic concurrency. A closed/cancelled bill answers
 * `409 BILL_NOT_OPEN`; a stale version answers `409 VERSION_CONFLICT`. On
 * success the bill detail cache is seeded with the new tip and the tip
 * total, and bill lists are invalidated.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Bill, BillTip } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface AddBillTipHookOptions {
  client?: ReturnType<typeof createAuthenticatedClient>;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface AddBillTipInput {
  billId: string;
  amountKurus: number;
  method?: "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER" | null;
  occurredAt?: string | null;
  version?: number | string;
  idempotencyKey?: string;
}

export function addBillTipMutationOptions(options: AddBillTipHookOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return {
    mutationKey: billKeys.tipAdd(options.businessId ?? null),
    mutationFn: ({
      billId,
      amountKurus,
      method,
      occurredAt,
      version,
      idempotencyKey,
    }: AddBillTipInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<BillTip>(
            `/v1/bills/${billId}/tips`,
            {
              amountKurus,
              ...(method !== undefined && { method }),
              ...(occurredAt !== undefined && { occurredAt }),
            },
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

export function useAddBillTip(options: AddBillTipHookOptions = {}) {
  const queryClient = useQueryClient();
  const { mutationKey, mutationFn } = addBillTipMutationOptions(options);
  return useMutation({
    mutationKey,
    mutationFn,
    onSuccess: async (data, variables) => {
      queryClient.setQueryData(
        billKeys.detail(options.businessId ?? null, variables.billId),
        (current: Bill | undefined) => {
          if (!current) return current;
          const tips = [...(current.tips ?? []), data];
          return {
            ...current,
            tips,
            tipTotalKurus:
              typeof current.tipTotalKurus === "number"
                ? current.tipTotalKurus + data.amountKurus
                : data.amountKurus,
          };
        },
      );
      await queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      });
    },
  });
}
