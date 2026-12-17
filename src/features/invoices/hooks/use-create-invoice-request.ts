/*
 * Create invoice request mutation hook (Web PLAN 3.1o, decision D7).
 *
 * `POST /v1/bills/{billId}/invoices` queues an asynchronous e-Document
 * invoice request (e-Archive) for a closed bill. OWNER/CASHIER only; the
 * backend enforces role and access level (403 otherwise) and the hook does
 * not decide. The schema requires an `Idempotency-Key` header, so the hook
 * generates one key per intent when the caller does not supply one and
 * reuses it on replay after a refresh. On success it returns the
 * `InvoiceRequest` (202 QUEUED) and invalidates the invoice list for the
 * bill. It issues no tokens, so it calls the backend directly with the
 * session-authenticated client. The endpoint answers `503 FEATURE_DISABLED`
 * until backend Phase 14.0 configures an e-Document integrator; that error
 * is surfaced to the caller rather than swallowed. Shapes come from
 * `docs/openapi.json`.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { CreateInvoiceRequest, InvoiceRequest } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { invoiceKeys } from "../keys";

export interface CreateInvoiceRequestOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface CreateInvoiceRequestInput {
  billId: string;
  body: CreateInvoiceRequest;
  idempotencyKey?: string;
}

export function createInvoiceRequestMutationOptions(
  options: CreateInvoiceRequestOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: invoiceKeys.create(options.businessId ?? null),
    mutationFn: ({
      billId,
      body,
      idempotencyKey,
    }: CreateInvoiceRequestInput & { idempotencyKey?: string }) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<InvoiceRequest>(`/v1/bills/${billId}/invoices`, body, {
            idempotencyKey: key,
          }),
        { method: "POST", idempotencyKey: key },
      );
    },
  });
}

export function useCreateInvoiceRequest(
  options: CreateInvoiceRequestOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation<InvoiceRequest, Error, CreateInvoiceRequestInput>({
    ...createInvoiceRequestMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: invoiceKeys.list(
          options.businessId ?? null,
          variables.billId,
        ),
      });
    },
  });
}
