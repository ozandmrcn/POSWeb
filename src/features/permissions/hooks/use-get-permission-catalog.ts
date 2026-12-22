/*
 * Hook for `GET /v1/permissions/catalog` (Web PLAN 16.1).
 *
 * Lists every configurable permission key with its group, description and
 * the default role mappings. Any signed-in user may read the catalog; the
 * owner-only surfaces that consume it are gated by the route guard and the
 * components themselves. The read is replayable through the session manager
 * after a 401, like every other GET in this codebase.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { PermissionCatalog } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { permissionKeys } from "../keys";

export interface PermissionHookOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

function getContext(options: PermissionHookOptions) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
  };
}

export function permissionCatalogQueryOptions(
  options: PermissionHookOptions = {},
) {
  const { manager, client } = getContext(options);
  return queryOptions({
    queryKey: permissionKeys.catalog(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<PermissionCatalog>("/v1/permissions/catalog", { signal }),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

export function useGetPermissionCatalog(options: PermissionHookOptions = {}) {
  return useQuery({
    ...permissionCatalogQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
