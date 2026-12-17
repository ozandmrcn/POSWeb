/*
 * Retry invoice request mutation hook (Web PLAN 3.1o, decision D7).
 *
 * `POST /v1/bills/{billId}/invoices/{invoiceId}/retry` re-queues a FAILED
 * e-Document invoice request through the outbox. OWNER/CASHIER only; the
 * backend enforces role and access level (403 otherwise) and the hook does
 * not decide. The schema requires an `Idempotency-Key` header, so the hook
 * generates one key per intent when the caller does not supply one and
 * reuses it on replay after a refresh. It returns the `InvoiceRequest`
 * (202 QUEUED). On success it invalidates the invoice detail and the list
 * for the bill so the ledger stays fresh. It issues no tokens, so it calls
 * the backend directly with the session-authenticated client. The endpoint
 * answers `503 FEATURE_DISABLED` until backend Phase 14.0 configures an
 * e-Document integrator; that error is surfaced to the caller rather than
 * swallowed. Shapes come from `docs/openapi.json`.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { InvoiceRequest } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { invoiceKeys } from "../keys";

export interface RetryInvoiceRequestOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface RetryInvoiceRequestInput {
  billId: string;
  invoiceId: string;
  idempotencyKey?: string;
}

export function retryInvoiceRequestMutationOptions(
  options: RetryInvoiceRequestOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: invoiceKeys.retry(options.businessId ?? null, ""),
    mutationFn: ({
      billId,
      invoiceId,
      idempotencyKey,
    }: RetryInvoiceRequestInput & { idempotencyKey?: string }) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<InvoiceRequest>(
            `/v1/bills/${billId}/invoices/${invoiceId}/retry`,
            undefined,
            { idempotencyKey: key },
          ),
        { method: "POST", idempotencyKey: key },
      );
    },
  });
}

export function useRetryInvoiceRequest(
  options: RetryInvoiceRequestOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation<InvoiceRequest, Error, RetryInvoiceRequestInput>({
    ...retryInvoiceRequestMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: invoiceKeys.detail(
          options.businessId ?? null,
          variables.invoiceId,
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: invoiceKeys.list(
          options.businessId ?? null,
          variables.billId,
        ),
      });
    },
  });
}
