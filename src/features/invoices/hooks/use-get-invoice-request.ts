/*
 * Get invoice request read hook (Web PLAN 3.1o, decision D7).
 *
 * `GET /v1/bills/{billId}/invoices/{invoiceId}` returns the current state
 * of a single e-Document invoice request. It uses the session-authenticated
 * client with `withSessionRetry` as a replayable GET (one refresh + replay
 * on 401). Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { InvoiceRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { invoiceKeys } from "../keys";

export interface GetInvoiceRequestOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  billId?: string;
  invoiceId?: string;
}

export function getInvoiceRequestQueryOptions(
  options: GetInvoiceRequestOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: invoiceKeys.detail(
      options.businessId ?? null,
      options.invoiceId ?? "",
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<InvoiceRequest>(
            `/v1/bills/${options.billId}/invoices/${options.invoiceId}`,
            { signal },
          ),
        { method: "GET" },
      ),
    enabled:
      (options.enabled ?? true) &&
      Boolean(options.billId) &&
      Boolean(options.invoiceId),
  });
}

export function useGetInvoiceRequest(options: GetInvoiceRequestOptions = {}) {
  return useQuery({
    ...getInvoiceRequestQueryOptions(options),
    enabled:
      (options.enabled ?? true) &&
      Boolean(options.billId) &&
      Boolean(options.invoiceId),
  });
}
