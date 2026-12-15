/*
 * Current-user read hook (Web PLAN 3.1b, decision D7).
 *
 * `GET /v1/auth/me` returns the user plus role/access context for the
 * active business (`businessId`/`userRole` are null claim-less). The call
 * goes to the backend directly with the session-authenticated client —
 * it issues no tokens, so no cookie handler is needed. The queryFn runs
 * through `SessionManager.withSessionRetry` as a replayable GET: on a 401
 * (expired access token) it refreshes once via the cookie handler, then
 * replays `me` exactly once. Callers gate the query with `enabled` from
 * the session state so signed-out screens never fire it.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { MeResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { authKeys } from "../keys";

export interface MeOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function meQueryOptions(options: MeOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: authKeys.me(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<MeResponse>("/v1/auth/me", { signal }),
        { method: "GET" },
      ),
  });
}

export function useMe(options: MeOptions = {}) {
  return useQuery({
    ...meQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
