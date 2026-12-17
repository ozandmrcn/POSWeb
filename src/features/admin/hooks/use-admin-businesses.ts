/*
 * Admin business list read hook with filters and cursor pagination (Web PLAN 9.2).
 *
 * Calls `GET /v1/admin/businesses` with optional status filter, cursor
 * (UUID), and limit (1..100, backend default 20). Uses the admin
 * session-authenticated client through `withSessionRetry` as a replayable
 * GET (one refresh + replay on 401). Never touches the user session.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  AdminBusinessListResponse,
  AdminBusinessStatus,
} from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export interface AdminBusinessesOptions {
  client?: ApiClient;
  manager?: SessionManager;
  status?: AdminBusinessStatus;
  cursor?: string;
  limit?: number;
  enabled?: boolean;
}

export function adminBusinessesQueryOptions(
  options: AdminBusinessesOptions = {},
) {
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: adminKeys.businesses({
      status: options.status,
      cursor: options.cursor,
      limit: options.limit,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<AdminBusinessListResponse>("/v1/admin/businesses", {
            signal,
            query: {
              status: options.status,
              cursor: options.cursor,
              limit: options.limit,
            },
          }),
        { method: "GET" },
      ),
  });
}

export function useAdminBusinesses(options: AdminBusinessesOptions = {}) {
  return useQuery({
    ...adminBusinessesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
