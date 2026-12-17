/*
 * Low-stock read hook (Web PLAN 3.1l, decision D7).
 *
 * `GET /v1/stock/low` lists active products with stock tracking enabled
 * that are at or below their low-stock threshold, for the active business.
 * It uses the session-authenticated client with `withSessionRetry` as a
 * replayable GET (one refresh + replay on 401). There are no query
 * parameters, so the hook is always enabled once a business is selected.
 * Money stays integer kurus on the wire and is only formatted at display
 * time. Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListLowStockResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { stockKeys } from "../keys";

export interface GetLowStockOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getLowStockQueryOptions(options: GetLowStockOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: stockKeys.low(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<ListLowStockResponse>("/v1/stock/low", { signal }),
        { method: "GET" },
      ),
  });
}

export function useGetLowStock(options: GetLowStockOptions = {}) {
  return useQuery({
    ...getLowStockQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
