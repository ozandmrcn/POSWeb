/*
 * Single product read hook (Web PLAN 3.1d, decision D7).
 *
 * `GET /v1/products/{productId}` returns one product for the active
 * business. It uses the session-authenticated client with `withSessionRetry`
 * as a replayable GET (one refresh + replay on 401). Disabled until an id
 * is supplied. The key slot is the active business id (null when the caller
 * does not pass one), never the product id.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Product } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface GetProductOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getProductQueryOptions(
  targetProductId: string,
  options: GetProductOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: menuKeys.products.detail(
      options.businessId ?? null,
      targetProductId,
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<Product>(`/v1/products/${targetProductId}`, { signal }),
        { method: "GET" },
      ),
  });
}

export function useGetProduct(
  targetProductId: string | null | undefined,
  options: GetProductOptions = {},
) {
  return useQuery({
    ...getProductQueryOptions(targetProductId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(targetProductId),
  });
}
