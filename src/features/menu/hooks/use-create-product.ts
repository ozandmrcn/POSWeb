/*
 * Create-product mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `POST /v1/products` creates a menu product. The form enforces the
 * schema limits (name 1-120, integer kurus price, VAT rate enum from the
 * OpenAPI schema) for instant feedback; the backend remains the authority
 * and enforces role and access level (403 otherwise). On success every
 * product cache entry for the business is invalidated. It issues no
 * tokens, so it calls the backend directly with the session-authenticated
 * client, and as a mutation without an idempotency key it is never
 * auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Product, CreateProductRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface CreateProductOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface CreateProductInput {
  input: CreateProductRequest;
}

export function createProductMutationOptions(
  options: CreateProductOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.create(options.businessId ?? null),
    mutationFn: ({ input }: CreateProductInput) =>
      client.post<Product>("/v1/products", input),
  });
}

export function useCreateProduct(options: CreateProductOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...createProductMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
