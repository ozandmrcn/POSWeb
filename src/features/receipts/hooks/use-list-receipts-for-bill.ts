/*
 * List receipts for a bill read hook (Web PLAN 3.1n, decision D7).
 *
 * `GET /v1/receipts/bills/{billId}/receipts` lists the immutable receipt
 * snapshots for a bill, newest first. It uses the session-authenticated
 * client with `withSessionRetry` as a replayable GET (one refresh + replay
 * on 401). The optional `columns` query parameter (32 or 42) controls the
 * plain-text rendering width. Money stays integer kurus on the wire and is
 * only formatted at display time. Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListReceiptsResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { receiptKeys } from "../keys";

export interface ListReceiptsForBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  billId?: string;
  columns?: 32 | 42;
}

export function listReceiptsForBillQueryOptions(
  options: ListReceiptsForBillOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: receiptKeys.list(
      options.businessId ?? null,
      options.billId ?? "",
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListReceiptsResponse>(
            `/v1/receipts/bills/${options.billId}/receipts`,
            { query: { columns: options.columns }, signal },
          ),
        { method: "GET" },
      ),
    enabled: (options.enabled ?? true) && Boolean(options.billId),
  });
}

export function useListReceiptsForBill(
  options: ListReceiptsForBillOptions = {},
) {
  return useQuery({
    ...listReceiptsForBillQueryOptions(options),
    enabled: (options.enabled ?? true) && Boolean(options.billId),
  });
}
