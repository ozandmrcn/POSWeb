/*
 * `POST /v1/bills/{billId}/tips` adds a tip to an open bill (`BILLS_PAYMENT`).
 * It requires an `Idempotency-Key` per tip intent and supports an optional
 * `If-Match` for optimistic concurrency. A closed/cancelled bill answers
 * `409 BILL_NOT_OPEN`; a stale version answers `409 VERSION_CONFLICT`. On
 * success the answer is the whole bill, which replaces the cached one. A
 * request whose answer got lost is retried with the same key, so a tip is
 * never recorded twice.
 */
"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Bill } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";
import { reconcileBillUpdated } from "../realtime";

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
          client.post<Bill>(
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
  const [attempt] = useState(createReplayGuard);
  const { mutationKey, mutationFn } = addBillTipMutationOptions(options);
  const businessId = options.businessId ?? null;
  return useMutation({
    mutationKey,
    mutationFn: (input: AddBillTipInput) =>
      attempt(
        `tip:${input.billId}:${input.amountKurus}:${input.method ?? ""}`,
        input.version === undefined ? undefined : Number(input.version),
        (idempotencyKey, version) =>
          mutationFn({ ...input, idempotencyKey, version }),
      ),
    onSuccess: (bill) => {
      if (businessId)
        reconcileBillUpdated(queryClient, businessId, {
          bill,
          previousTableId: null,
        });
    },
    // Also after a refusal: a conflict means the cached bill is old.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: billKeys.all(businessId) }),
  });
}
