/*
 * Product list read hook (Web PLAN 3.1d, decision D7).
 *
 * `GET /v1/products` returns cursor-paginated products for the active
 * business, optionally filtered by `isActive` and `categoryId`. It uses
 * the session-authenticated client with `withSessionRetry` as a replayable
 * GET (one refresh + replay on 401). The list key carries cursor, limit
 * and the filters (see `keys.ts`) so pages never collide in the cache.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListProductsResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface ListProductsOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  limit?: number;
  cursor?: string;
  isActive?: boolean;
  categoryId?: string;
}

export function listProductsQueryOptions(options: ListProductsOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: menuKeys.products.list(options.businessId ?? null, {
      limit: options.limit,
      cursor: options.cursor,
      isActive: options.isActive,
      categoryId: options.categoryId,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListProductsResponse>("/v1/products", {
            query: {
              limit: options.limit,
              cursor: options.cursor,
              isActive: options.isActive,
              categoryId: options.categoryId,
            },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListProducts(options: ListProductsOptions = {}) {
  return useQuery({
    ...listProductsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
