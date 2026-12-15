/*
 * Upload/replace product image mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `PUT /v1/products/{productId}/image` uploads or replaces the product
 * image as multipart/form-data. The calling screen validates type
 * (JPEG/PNG/WebP) and size (2 MiB) before this hook runs for instant
 * feedback; the backend decision (`400`/`413`/`415`, `503 FEATURE_DISABLED`
 * while image storage is off) is final. The `Content-Type` header is
 * deliberately NOT set here: the API client detects FormData and lets
 * fetch add the multipart boundary, which a manual header would break.
 * On success every product cache entry for the business is invalidated so
 * the new image URL is fetched. As a mutation without an idempotency key
 * it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Product } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface UploadProductImageOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface UploadProductImageInput {
  productId: string;
  file: File;
}

export function uploadProductImageMutationOptions(
  options: UploadProductImageOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.image.upload(options.businessId ?? null),
    mutationFn: ({ productId, file }: UploadProductImageInput) => {
      const formData = new FormData();
      formData.append("file", file);
      return client.put<Product>(`/v1/products/${productId}/image`, formData);
    },
  });
}

export function useUploadProductImage(options: UploadProductImageOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...uploadProductImageMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
