/*
 * Delete-product mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `DELETE /v1/products/{productId}` deletes a product and answers 204
 * with no body. The backend enforces role and access level (403/404
 * otherwise); the hook does not decide. On success every product cache
 * entry for the business is invalidated. It issues no tokens, so it calls
 * the backend directly with the session-authenticated client, and as a
 * mutation without an idempotency key it is never auto-replayed.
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

export interface DeleteProductOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface DeleteProductInput {
  productId: string;
}

export function deleteProductMutationOptions(
  options: DeleteProductOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.delete(options.businessId ?? null),
    mutationFn: ({ productId }: DeleteProductInput) =>
      client.delete<void>(`/v1/products/${productId}`),
  });
}

export function useDeleteProduct(options: DeleteProductOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteProductMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
