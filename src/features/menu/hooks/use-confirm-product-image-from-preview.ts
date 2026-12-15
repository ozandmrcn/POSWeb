/*
 * Confirm product image from preview mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `POST /v1/products/{productId}/image/from-preview` attaches a generated
 * preview to the product. The `previewId` comes from
 * `POST /v1/products/image-generations`; the preview must belong to this
 * business and must not be expired (the backend answers 404 otherwise,
 * and 503 while image storage is off). On success every product cache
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
import type {
  Product,
  ConfirmProductImagePreviewRequest,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface ConfirmProductImageFromPreviewOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface ConfirmProductImageFromPreviewInput {
  productId: string;
  input: ConfirmProductImagePreviewRequest;
}

export function confirmProductImageFromPreviewMutationOptions(
  options: ConfirmProductImageFromPreviewOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.image.confirmPreview(
      options.businessId ?? null,
    ),
    mutationFn: ({ productId, input }: ConfirmProductImageFromPreviewInput) =>
      client.post<Product>(
        `/v1/products/${productId}/image/from-preview`,
        input,
      ),
  });
}

export function useConfirmProductImageFromPreview(
  options: ConfirmProductImageFromPreviewOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...confirmProductImageFromPreviewMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
