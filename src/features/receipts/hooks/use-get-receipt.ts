/*
 * Get receipt read hook (Web PLAN 3.1n, decision D7).
 *
 * `GET /v1/receipts/{receiptId}` reads a single immutable receipt with its
 * snapshot, for the active business. It uses the session-authenticated
 * client with `withSessionRetry` as a replayable GET (one refresh + replay
 * on 401). The hook is disabled until a receipt id is supplied. Money
 * stays integer kurus on the wire and is only formatted at display time.
 * Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Receipt } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { receiptKeys } from "../keys";

export interface GetReceiptOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  receiptId?: string;
  columns?: 32 | 42;
}

export function getReceiptQueryOptions(options: GetReceiptOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: receiptKeys.detail(
      options.businessId ?? null,
      options.receiptId ?? "",
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<Receipt>(`/v1/receipts/${options.receiptId}`, {
            query: { columns: options.columns },
            signal,
          }),
        { method: "GET" },
      ),
    enabled: (options.enabled ?? true) && Boolean(options.receiptId),
  });
}

export function useGetReceipt(options: GetReceiptOptions = {}) {
  return useQuery({
    ...getReceiptQueryOptions(options),
    enabled: (options.enabled ?? true) && Boolean(options.receiptId),
  });
}
