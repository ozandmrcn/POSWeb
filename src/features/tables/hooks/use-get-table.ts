/*
 * Single table read hook (Web PLAN 3.1e, decision D7).
 *
 * `GET /v1/tables/{tableId}` returns one table for the active business.
 * It uses the session-authenticated client with `withSessionRetry` as a
 * replayable GET (one refresh + replay on 401). Disabled until an id is
 * supplied. The key slot is the active business id (null when the caller
 * does not pass one), never the table id.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Table } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "../keys";

export interface GetTableOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getTableQueryOptions(
  targetTableId: string,
  options: GetTableOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: tableKeys.detail(options.businessId ?? null, targetTableId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<Table>(`/v1/tables/${targetTableId}`, { signal }),
        { method: "GET" },
      ),
  });
}

export function useGetTable(
  targetTableId: string | null | undefined,
  options: GetTableOptions = {},
) {
  return useQuery({
    ...getTableQueryOptions(targetTableId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(targetTableId),
  });
}
