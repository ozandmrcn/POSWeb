/*
 * Category list read hook (Web PLAN 3.1d, decision D7).
 *
 * `GET /v1/categories` returns cursor-paginated categories for the active
 * business, optionally filtered by `isActive`. It uses the
 * session-authenticated client with `withSessionRetry` as a replayable GET
 * (one refresh + replay on 401). The list key carries cursor, limit and
 * the filter (see `keys.ts`) so pages never collide in the cache.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListCategoriesResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface ListCategoriesOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  limit?: number;
  cursor?: string;
  isActive?: boolean;
}

export function listCategoriesQueryOptions(
  options: ListCategoriesOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: menuKeys.categories.list(options.businessId ?? null, {
      limit: options.limit,
      cursor: options.cursor,
      isActive: options.isActive,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListCategoriesResponse>("/v1/categories", {
            query: {
              limit: options.limit,
              cursor: options.cursor,
              isActive: options.isActive,
            },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListCategories(options: ListCategoriesOptions = {}) {
  return useQuery({
    ...listCategoriesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
