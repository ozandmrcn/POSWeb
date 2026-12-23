/*
 * Complete active catalog for the order screen. `GET /v1/products` is cursor
 * paginated and has no text search, so searching and category filtering are
 * only correct when every page is loaded. This hook follows the cursor until
 * the backend reports the end. The key stays under the products prefix, so
 * catalog mutations invalidate it like any other product list.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListProductsResponse, Product } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

/** Largest page the backend accepts. */
const PAGE_LIMIT = 200;

export interface ListAllProductsOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function listAllProductsQueryOptions(
  options: ListAllProductsOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: [
      ...menuKeys.products.all(options.businessId ?? null),
      "all-active",
    ] as const,
    queryFn: async ({ signal }) => {
      const products: Product[] = [];
      let cursor: string | undefined;
      do {
        const page = await manager.withSessionRetry(
          () =>
            client.get<ListProductsResponse>("/v1/products", {
              query: { limit: PAGE_LIMIT, cursor, isActive: true },
              signal,
            }),
          { method: "GET" },
        );
        products.push(...page.data);
        cursor = page.meta?.hasMore
          ? ((page.meta.nextCursor as string | null) ?? undefined)
          : undefined;
      } while (cursor);
      return products;
    },
  });
}

export function useListAllProducts(options: ListAllProductsOptions = {}) {
  return useQuery({
    ...listAllProductsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
