/*
 * Table activity log (backend 18.3): `GET /v1/table-activity`, newest first,
 * filtered by time and table and cursor-paginated. It needs the
 * `TABLE_ACTIVITY_READ` permission; a `403` is left to the screen.
 */
"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListTableActivityResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { retryUnlessRefused } from "@/lib/query/retry-unless-refused";
import { tableKeys, type TableActivityParams } from "../keys";

export interface ListTableActivityOptions extends TableActivityParams {
  client?: ApiClient;
  manager?: SessionManager;
  businessId: string | null;
  enabled?: boolean;
}

export function useListTableActivity(options: ListTableActivityOptions) {
  const { businessId, from, to, tableId, actorUserId, limit } = options;
  const params = { from, to, tableId, actorUserId, limit };
  return useInfiniteQuery({
    queryKey: tableKeys.activity(businessId, params),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => {
      const manager = options.manager ?? defaultSession;
      const client = options.client ?? createAuthenticatedClient(manager);
      return manager.withSessionRetry(
        () =>
          client.get<ListTableActivityResponse>("/v1/table-activity", {
            query: { ...params, cursor: pageParam },
            signal,
          }),
        { method: "GET" },
      );
    },
    getNextPageParam: (page) =>
      page.meta.hasMore ? (page.meta.nextCursor ?? undefined) : undefined,
    retry: retryUnlessRefused,
    enabled: (options.enabled ?? true) && Boolean(businessId),
  });
}
