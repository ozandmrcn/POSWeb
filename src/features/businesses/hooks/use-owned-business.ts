/*
 * Owned-business detail hook (Web PLAN 4.1). The backend derives the
 * caller's OWNER access and payment state from the access token; the target
 * business id is only a lookup path and never a client authority.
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

export interface OwnedBusinessOptions {
  targetBusinessId: string | null;
  businessId?: string | null;
  client?: ApiClient;
  manager?: SessionManager;
  enabled?: boolean;
}

export function ownedBusinessQueryOptions(options: OwnedBusinessOptions) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  const targetBusinessId = options.targetBusinessId;
  return queryOptions({
    queryKey: businessKeys.detail(
      options.businessId ?? null,
      targetBusinessId ?? "none",
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<OwnedBusiness>(
            `/v1/businesses/${encodeURIComponent(targetBusinessId ?? "")}`,
            { signal },
          ),
        { method: "GET" },
      ),
    enabled: (options.enabled ?? true) && Boolean(targetBusinessId),
  });
}

export function useOwnedBusiness(options: OwnedBusinessOptions) {
  return useQuery(ownedBusinessQueryOptions(options));
}
