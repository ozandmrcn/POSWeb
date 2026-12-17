/*
 * Stock movements read hook (Web PLAN 3.1l, decision D7).
 *
 * `GET /v1/stock/movements` returns the append-only stock movement ledger
 * (newest first) for the active business, cursor-paginated with optional
 * `productId`, `limit` and `cursor`. It uses the session-authenticated
 * client with `withSessionRetry` as a replayable GET (one refresh + replay
 * on 401). The list key carries productId, limit and cursor so pages never
 * collide in the cache. Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  CursorPaginationParams,
  ListStockMovementsResponse,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { stockKeys } from "../keys";

export interface ListStockMovementsOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  productId?: string;
  limit?: number;
  cursor?: string;
}

export function listStockMovementsQueryOptions(
  options: ListStockMovementsOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  const params: CursorPaginationParams &
    Record<string, string | number | boolean | null | undefined> = {
    limit: options.limit,
    cursor: options.cursor,
    productId: options.productId,
  };
  return queryOptions({
    queryKey: stockKeys.movements(options.businessId ?? null, {
      productId: options.productId,
      limit: options.limit,
      cursor: options.cursor,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListStockMovementsResponse>("/v1/stock/movements", {
            query: params,
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListStockMovements(options: ListStockMovementsOptions = {}) {
  return useQuery({
    ...listStockMovementsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
