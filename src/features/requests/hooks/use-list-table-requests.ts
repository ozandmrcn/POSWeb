/* Reads the cursor-paginated table-request queue, newest first, page by page. */
"use client";

import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { requestKeys, type TableRequestListParams } from "../keys";
import type { ListTableRequestsResponse, TableRequest } from "../types";

export interface ListTableRequestsOptions extends TableRequestListParams {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function listTableRequestsQueryOptions(
  options: ListTableRequestsOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return infiniteQueryOptions({
    queryKey: requestKeys.list(options.businessId ?? null, options),
    queryFn: ({ pageParam, signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListTableRequestsResponse>("/v1/table-requests", {
            query: {
              status: options.status,
              type: options.type,
              tableId: options.tableId,
              billId: options.billId,
              limit: options.limit ?? 50,
              cursor: pageParam,
            },
            signal,
          }),
        { method: "GET" },
      ),
    initialPageParam: options.cursor,
    getNextPageParam: (last) =>
      last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined,
    select: (result): { data: TableRequest[] } => ({
      data: result.pages.flatMap((page) => page.data),
    }),
    enabled: options.enabled ?? true,
  });
}

export function useListTableRequests(options: ListTableRequestsOptions = {}) {
  return useInfiniteQuery(listTableRequestsQueryOptions(options));
}
