/*
 * Set default product image mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `PUT /v1/products/{productId}/image/default` assigns a shared library
 * image to the product. The `id` comes from `GET /v1/product-images` (a
 * fixed enum of Turkish food/drink names in the schema). The backend
 * answers `503 FEATURE_DISABLED` while image storage is off. On success
 * every product cache entry for the business is invalidated. It issues no
 * tokens, so it calls the backend directly with the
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
import type { Product, SetDefaultProductImage } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface SetDefaultProductImageOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface SetDefaultProductImageInput {
  productId: string;
  input: SetDefaultProductImage;
}

export function setDefaultProductImageMutationOptions(
  options: SetDefaultProductImageOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.image.setDefault(options.businessId ?? null),
    mutationFn: ({ productId, input }: SetDefaultProductImageInput) =>
      client.put<Product>(`/v1/products/${productId}/image/default`, input),
  });
}

export function useSetDefaultProductImage(
  options: SetDefaultProductImageOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...setDefaultProductImageMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
