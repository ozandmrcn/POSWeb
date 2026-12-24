/*
 * Table areas in the order the owner chose (Web PLAN 18.2). Every page is
 * read: the floor needs all of them for its tabs, and a new order must name
 * every area exactly once.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { fetchAllPages } from "@/lib/api/all-pages";
import type { ApiClient } from "@/lib/api/client";
import type { ListTableAreasResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableAreaKeys } from "../keys";

export interface TableAreaHookOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export function listTableAreasQueryOptions(options: TableAreaHookOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: tableAreaKeys.list(options.businessId ?? null),
    queryFn: ({ signal }) =>
      fetchAllPages((page) =>
        manager.withSessionRetry(
          () =>
            client.get<ListTableAreasResponse>("/v1/table-areas", {
              query: page,
              signal,
            }),
          { method: "GET" },
        ),
      ),
  });
}

export function useListTableAreas(
  options: TableAreaHookOptions & { enabled?: boolean } = {},
) {
  return useQuery({
    ...listTableAreasQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
