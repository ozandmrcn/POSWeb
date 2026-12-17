/*
 * Build fiscal document mutation hook (Web PLAN 3.1n, decision D7).
 *
 * `POST /v1/bills/{billId}/fiscal` builds fiscal sale data for a closed
 * bill (register sale data; returns `503 FEATURE_DISABLED` until the
 * ÖKC vendor adapter is configured in backend Phase 13.0). OWNER/CASHIER
 * only; the backend enforces role and access level (403 otherwise) and the
 * hook does not decide. It returns the `FiscalDocumentResult`. There is
 * no `Idempotency-Key` header on this endpoint, so the mutation is never
 * auto-replayed on 401. It issues no tokens, so it calls the backend
 * directly with the session-authenticated client. Shapes come from
 * `docs/openapi.json`.
 */
"use client";

import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { FiscalDocumentResult } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { receiptKeys } from "../keys";

export interface BuildFiscalDocumentOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface BuildFiscalDocumentInput {
  billId: string;
}

export function buildFiscalDocumentMutationOptions(
  options: BuildFiscalDocumentOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: receiptKeys.fiscal(options.businessId ?? null, ""),
    mutationFn: ({ billId }: BuildFiscalDocumentInput) =>
      client.post<FiscalDocumentResult>(`/v1/bills/${billId}/fiscal`),
  });
}

export function useBuildFiscalDocument(
  options: BuildFiscalDocumentOptions = {},
) {
  return useMutation<FiscalDocumentResult, Error, BuildFiscalDocumentInput>({
    ...buildFiscalDocumentMutationOptions(options),
  });
}
