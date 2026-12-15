/*
 * Update-product mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `PATCH /v1/products/{productId}` updates a product (name, price, VAT,
 * category, active). The backend enforces role and access level
 * (403/404 otherwise); the hook does not decide. On success every product
 * cache entry for the business is invalidated so list and detail screens
 * refetch. It issues no tokens, so it calls the backend directly with the
 * session-authenticated client, and as a mutation without an idempotency
 * key it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Product, UpdateProductRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface UpdateProductOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface UpdateProductInput {
  productId: string;
  input: UpdateProductRequest;
}

export function updateProductMutationOptions(
  options: UpdateProductOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.update(options.businessId ?? null),
    mutationFn: ({ productId, input }: UpdateProductInput) =>
      client.patch<Product>(`/v1/products/${productId}`, input),
  });
}

export function useUpdateProduct(options: UpdateProductOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...updateProductMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
