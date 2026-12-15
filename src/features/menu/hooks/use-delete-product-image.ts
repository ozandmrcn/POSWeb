/*
 * Delete product image mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `DELETE /v1/products/{productId}/image` removes the product image and
 * answers 204 with no body (OpenAPI snapshot) — it does NOT return the
 * product, so this hook resolves `void` and the refetch after
 * invalidation brings the placeholder state. On success every product
 * cache entry for the business is invalidated. The backend answers 503
 * while image storage is off. As a mutation without an idempotency key
 * it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface DeleteProductImageOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface DeleteProductImageInput {
  productId: string;
}

export function deleteProductImageMutationOptions(
  options: DeleteProductImageOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.image.delete(options.businessId ?? null),
    mutationFn: ({ productId }: DeleteProductImageInput) =>
      client.delete<void>(`/v1/products/${productId}/image`),
  });
}

export function useDeleteProductImage(options: DeleteProductImageOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteProductImageMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
