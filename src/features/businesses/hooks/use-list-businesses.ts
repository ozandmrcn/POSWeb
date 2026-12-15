/*
 * Business list read hook (Web PLAN 3.1c/3.4, decision D7).
 *
 * `GET /v1/businesses` returns every business the signed-in account
 * belongs to (`{ data, meta }`; the backend list is not paginated, the
 * meta cursor is always null today). It issues no tokens, so it goes
 * straight to the backend with the session-authenticated client through
 * `withSessionRetry` as a replayable GET (one refresh + replay on 401).
 * Callers gate it with `enabled` from the session state.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { BusinessListResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { businessKeys } from "../keys";

export interface ListBusinessesOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function listBusinessesQueryOptions(
  options: ListBusinessesOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: businessKeys.list(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<BusinessListResponse>("/v1/businesses", { signal }),
        { method: "GET" },
      ),
  });
}

export function useListBusinesses(options: ListBusinessesOptions = {}) {
  return useQuery({
    ...listBusinessesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
