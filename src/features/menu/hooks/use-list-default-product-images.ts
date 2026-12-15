/*
 * Default product images list read hook (Web PLAN 3.1d, decision D7).
 *
 * `GET /v1/product-images` returns the shared library of default product
 * images (Turkish food/drink names with translations). The endpoint takes
 * only an optional `q` query for Turkish-insensitive name matching — it
 * has no cursor pagination, so this hook sends no `limit`/`cursor`. It
 * uses the session-authenticated client with `withSessionRetry` as a
 * replayable GET (one refresh + replay on 401). The list key carries the
 * query so different searches never collide in the cache.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListDefaultProductImagesResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface ListDefaultProductImagesOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  query?: string;
}

export function listDefaultProductImagesQueryOptions(
  options: ListDefaultProductImagesOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: menuKeys.defaultImages.list(
      options.businessId ?? null,
      options.query,
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListDefaultProductImagesResponse>("/v1/product-images", {
            query: { q: options.query },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListDefaultProductImages(
  options: ListDefaultProductImagesOptions = {},
) {
  return useQuery({
    ...listDefaultProductImagesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
