/*
 * Record-bill-payment mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `POST /v1/bills/{billId}/payments` records a payment part (cash,
 * card, meal voucher or other) on an open bill. The amount and an optional
 * terminal reference are sent; for cash, the backend treats the amount as
 * the cash handed over and computes change. Card numbers are never collected
 * here. It carries a required
 * `Idempotency-Key` (generated once per intent when the caller does
 * not supply one) and an optional `If-Match` with the bill version the
 * caller last saw. A stale version or an amount exceeding what remains
 * to pay becomes a `409` (`VERSION_CONFLICT` or
 * `PAYMENT_EXCEEDS_REMAINING`); the hook only propagates the error. On
 * success the bill detail and the business bill list are invalidated.
 * It issues no tokens, so it calls the backend directly with the
 * session-authenticated client; as a mutation with both replay keys it
 * is replay-safe once after a refresh.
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

export interface RecordBillPaymentOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export type CashSettlement = "RETURN_CHANGE" | "KEEP_AS_CREDIT";

export interface RecordBillPaymentInput {
  billId: string;
  method: "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER";
  amountKurus: number;
  cashSettlement?: CashSettlement;
  tenderedKurus?: number;
  terminalReference?: string;
  occurredAt?: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function recordBillPaymentMutationOptions(
  options: RecordBillPaymentOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.payment.record(options.businessId ?? null),
    mutationFn: ({
      billId,
      method,
      amountKurus,
      cashSettlement,
      tenderedKurus,
      terminalReference,
      occurredAt,
      version,
      idempotencyKey,
    }: RecordBillPaymentInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/payments`,
            {
              method,
              amountKurus,
              ...(method === "CASH" && cashSettlement
                ? { cashSettlement }
                : {}),
              ...(method === "CASH" && tenderedKurus !== undefined
                ? { tenderedKurus }
                : {}),
              terminalReference,
              occurredAt,
            },
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useRecordBillPayment(options: RecordBillPaymentOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...recordBillPaymentMutationOptions(options),
    onSuccess: async (data, variables) => {
      // Payments change the derived balance and available cash credit. Use
      // the server's returned bill immediately; never reconstruct those
      // values from the entered tender in the client.
      queryClient.setQueryData(
        billKeys.detail(options.businessId ?? null, variables.billId),
        data,
      );
      await queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      });
      await queryClient.invalidateQueries({
        queryKey: billKeys.detail(options.businessId ?? null, variables.billId),
      });
    },
  });
}
