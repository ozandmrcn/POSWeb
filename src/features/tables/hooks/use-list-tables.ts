/*
 * Table list read hook (Web PLAN 3.1e, decision D7).
 *
 * `GET /v1/tables` returns cursor-paginated tables for the active
 * business, optionally filtered by `isActive`. It uses the
 * session-authenticated client with `withSessionRetry` as a replayable
 * GET (one refresh + replay on 401). The list key carries cursor, limit
 * and the filter (see `keys.ts`) so pages never collide in the cache.
 * Whether a table is free or occupied is bill state, not table state;
 * this hook only returns the table rows themselves.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListTablesResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "../keys";

export interface ListTablesOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  limit?: number;
  cursor?: string;
  isActive?: boolean;
}

export function listTablesQueryOptions(options: ListTablesOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: tableKeys.list(options.businessId ?? null, {
      limit: options.limit,
      cursor: options.cursor,
      isActive: options.isActive,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListTablesResponse>("/v1/tables", {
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

export function useListTables(options: ListTablesOptions = {}) {
  return useQuery({
    ...listTablesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
