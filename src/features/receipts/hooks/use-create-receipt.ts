/*
 * Create receipt mutation hook (Web PLAN 3.1n, decision D7).
 *
 * `POST /v1/receipts/bills/{billId}/receipts` creates a non-fiscal receipt
 * snapshot (`BILL_SUMMARY` for any bill, `PAYMENT_SLIP` for a closed,
 * fully paid bill). OWNER/CASHIER only; the backend enforces role and
 * access level (403 otherwise) and the hook does not decide. The schema
 * requires an `Idempotency-Key` header, so the hook generates one key per
 * intent when the caller does not supply one and reuses it on replay after
 * a refresh. On success it returns the `Receipt` and invalidates the
 * receipt list for the bill. It issues no tokens, so it calls the backend
 * directly with the session-authenticated client.
 * Shapes come from `docs/openapi.json`.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Receipt } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { receiptKeys } from "../keys";

export interface CreateReceiptOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface CreateReceiptInput {
  billId: string;
  kind: "BILL_SUMMARY" | "PAYMENT_SLIP";
  idempotencyKey?: string;
}

export function createReceiptMutationOptions(
  options: CreateReceiptOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: receiptKeys.create(options.businessId ?? null),
    mutationFn: ({
      billId,
      kind,
      idempotencyKey,
    }: CreateReceiptInput & { idempotencyKey?: string }) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Receipt>(
            `/v1/receipts/bills/${billId}/receipts`,
            { kind },
            { idempotencyKey: key },
          ),
        { method: "POST", idempotencyKey: key },
      );
    },
  });
}

export function useCreateReceipt(options: CreateReceiptOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation<Receipt, Error, CreateReceiptInput>({
    ...createReceiptMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: receiptKeys.list(
          options.businessId ?? null,
          variables.billId,
        ),
      });
    },
  });
}
