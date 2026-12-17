/*
 * Admin business detail read hook (Web PLAN 9.2).
 *
 * Calls `GET /v1/admin/businesses/{businessId}` for a single business
 * including its status, closedAt timestamp, and members list. Uses the
 * admin session-authenticated client through `withSessionRetry` as a
 * replayable GET. Disabled until a non-empty businessId is provided.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { AdminBusinessDto } from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export interface AdminBusinessOptions {
  client?: ApiClient;
  manager?: SessionManager;
  enabled?: boolean;
}

export function adminBusinessQueryOptions(
  businessId: string,
  options: AdminBusinessOptions = {},
) {
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: adminKeys.businessDetail(businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<AdminBusinessDto>(`/v1/admin/businesses/${businessId}`, {
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useAdminBusiness(
  businessId: string | null | undefined,
  options: AdminBusinessOptions = {},
) {
  return useQuery({
    ...adminBusinessQueryOptions(businessId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(businessId),
  });
}
