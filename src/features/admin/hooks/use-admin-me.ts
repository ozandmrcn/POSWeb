/*
 * Admin current-admin read hook (Web PLAN 9.1).
 *
 * `GET /v1/admin/auth/me` is called directly against the backend with
 * the admin access token (the call is bearer-authenticated, so no
 * cookie route handler is involved). It runs through
 * `adminSession.withSessionRetry`: on a 401 the access token is
 * refreshed once via the admin refresh cookie handler, then `me` is
 * replayed exactly once.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { AdminMeResponse } from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export interface AdminMeOptions {
  client?: ApiClient;
  manager?: SessionManager;
  enabled?: boolean;
}

export function adminMeQueryOptions(options: AdminMeOptions = {}) {
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: adminKeys.me(),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<AdminMeResponse>("/v1/admin/auth/me", { signal }),
        { method: "GET" },
      ),
  });
}

export function useAdminMe(options: AdminMeOptions = {}) {
  return useQuery({
    ...adminMeQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
