/*
 * Reprint receipt mutation hook (Web PLAN 3.1n, decision D7).
 *
 * `POST /v1/receipts/{receiptId}/reprint` reprints an existing receipt,
 * incrementing its print count, and returns the `Receipt`. OWNER/CASHIER
 * only; the backend enforces role and access level (403 otherwise) and
 * the hook does not decide. The schema defines no `Idempotency-Key` header
 * for this endpoint, so the mutation is never auto-replayed on 401. On
 * success it invalidates the receipt list and detail so the print count
 * stays fresh. It issues no tokens, so it calls the backend directly with
 * the session-authenticated client. Shapes come from `docs/openapi.json`.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Receipt } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { receiptKeys } from "../keys";

export interface ReprintReceiptOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface ReprintReceiptInput {
  receiptId: string;
}

export function reprintReceiptMutationOptions(
  options: ReprintReceiptOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: receiptKeys.reprint(options.businessId ?? null),
    mutationFn: ({ receiptId }: ReprintReceiptInput) =>
      client.post<Receipt>(`/v1/receipts/${receiptId}/reprint`),
  });
}

export function useReprintReceipt(options: ReprintReceiptOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation<Receipt, Error, ReprintReceiptInput>({
    ...reprintReceiptMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: receiptKeys.detail(
          options.businessId ?? null,
          variables.receiptId,
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: receiptKeys.all(options.businessId ?? null),
      });
    },
  });
}
