/*
 * List invoice requests read hook (Web PLAN 3.1o, decision D7).
 *
 * `GET /v1/bills/{billId}/invoices` lists the e-Document invoice requests
 * for a bill, newest first. It uses the session-authenticated client with
 * `withSessionRetry` as a replayable GET (one refresh + replay on 401).
 * Money stays integer kurus on the wire and is only formatted at display
 * time. Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListInvoiceRequestsResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { invoiceKeys } from "../keys";

export interface ListInvoiceRequestsOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  billId?: string;
}

export function listInvoiceRequestsQueryOptions(
  options: ListInvoiceRequestsOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: invoiceKeys.list(
      options.businessId ?? null,
      options.billId ?? "",
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListInvoiceRequestsResponse>(
            `/v1/bills/${options.billId}/invoices`,
            { signal },
          ),
        { method: "GET" },
      ),
    refetchInterval: (query) => {
      const requests = query.state.data?.data ?? [];
      return requests.some(
        (request) => request.status === "QUEUED" || request.status === "SENT",
      )
        ? 5000
        : false;
    },
    enabled: (options.enabled ?? true) && Boolean(options.billId),
  });
}

export function useListInvoiceRequests(
  options: ListInvoiceRequestsOptions = {},
) {
  return useQuery({
    ...listInvoiceRequestsQueryOptions(options),
    enabled: (options.enabled ?? true) && Boolean(options.billId),
  });
}
