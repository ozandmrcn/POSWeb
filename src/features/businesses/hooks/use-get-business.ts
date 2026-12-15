/*
 * Owned-business read hook (Web PLAN 3.1c, decision D7).
 *
 * `GET /v1/businesses/{businessId}` returns the owned-business view
 * (role, subscription status, access level, closed flag) for a business
 * the caller belongs to; the backend answers 404 for unknown or foreign
 * ids, so the id here is only ever a membership id from the list. Like
 * the list read it uses the session-authenticated client with
 * `withSessionRetry`, and it stays disabled until an id is supplied.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { OwnedBusiness } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { businessKeys } from "../keys";

export interface GetBusinessOptions {
  client?: ApiClient;
  manager?: SessionManager;
  /** Active-business slot for the key; defaults to the loaded business. */
  businessId?: string | null;
  enabled?: boolean;
}

export function getBusinessQueryOptions(
  targetBusinessId: string,
  options: GetBusinessOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: businessKeys.detail(
      options.businessId ?? targetBusinessId,
      targetBusinessId,
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<OwnedBusiness>(`/v1/businesses/${targetBusinessId}`, {
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useGetBusiness(
  targetBusinessId: string | null | undefined,
  options: GetBusinessOptions = {},
) {
  return useQuery({
    ...getBusinessQueryOptions(targetBusinessId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(targetBusinessId),
  });
}
