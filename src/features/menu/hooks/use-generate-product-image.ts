/*
 * Generate product image preview mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `POST /v1/products/image-generations` generates an AI image preview for a
 * product. The prompt (1-120 in the OpenAPI schema) names the product; the
 * server owns the photo template. Returns a short-lived `previewId` and
 * `previewUrl` with `expiresAt`; attach it with
 * `POST /v1/products/{id}/image/from-preview`. Handles
 * `429 IMAGE_GENERATION_LIMIT_EXCEEDED` and `503 FEATURE_DISABLED` (the
 * stable codes reach the caller as typed `ApiError`s for translation).
 * It issues no tokens, so it calls the backend directly with the
 * session-authenticated client, and as a mutation without an idempotency
 * key it is never auto-replayed.
 */
"use client";

import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  GenerateProductImageRequest,
  ProductImagePreview,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface GenerateProductImageOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface GenerateProductImageInput {
  input: GenerateProductImageRequest;
}

export function generateProductImageMutationOptions(
  options: GenerateProductImageOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.imageGeneration.generate(options.businessId ?? null),
    mutationFn: ({ input }: GenerateProductImageInput) =>
      client.post<ProductImagePreview>("/v1/products/image-generations", input),
  });
}

export function useGenerateProductImage(
  options: GenerateProductImageOptions = {},
) {
  return useMutation(generateProductImageMutationOptions(options));
}
