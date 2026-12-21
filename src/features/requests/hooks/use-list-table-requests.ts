/* Reads the cursor-paginated table-request queue for the active business. */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { requestKeys, type TableRequestListParams } from "../keys";
import type { ListTableRequestsResponse } from "../types";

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
  return queryOptions({
    queryKey: requestKeys.list(options.businessId ?? null, options),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListTableRequestsResponse>("/v1/table-requests", {
            query: {
              status: options.status,
              type: options.type,
              tableId: options.tableId,
              billId: options.billId,
              limit: options.limit ?? 50,
              cursor: options.cursor,
            },
            signal,
          }),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

export function useListTableRequests(options: ListTableRequestsOptions = {}) {
  return useQuery(listTableRequestsQueryOptions(options));
}
