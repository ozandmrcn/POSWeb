/*
 * Single category read hook (Web PLAN 3.1d, decision D7).
 *
 * `GET /v1/categories/{categoryId}` returns one category for the active
 * business. It uses the session-authenticated client with `withSessionRetry`
 * as a replayable GET (one refresh + replay on 401). Disabled until an id
 * is supplied. The key slot is the active business id (null when the caller
 * does not pass one), never the category id.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Category } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface GetCategoryOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getCategoryQueryOptions(
  targetCategoryId: string,
  options: GetCategoryOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: menuKeys.categories.detail(
      options.businessId ?? null,
      targetCategoryId,
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<Category>(`/v1/categories/${targetCategoryId}`, {
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useGetCategory(
  targetCategoryId: string | null | undefined,
  options: GetCategoryOptions = {},
) {
  return useQuery({
    ...getCategoryQueryOptions(targetCategoryId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(targetCategoryId),
  });
}
