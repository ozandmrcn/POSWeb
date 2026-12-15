/*
 * Create-category mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `POST /v1/categories` creates a menu category. The name limit (1-80 in
 * the OpenAPI schema) is enforced by the form for instant feedback; the
 * backend remains the authority and enforces role and access level
 * (403 otherwise). On success every category cache entry for the business
 * is invalidated so list and detail screens refetch. It issues no tokens,
 * so it calls the backend directly with the session-authenticated client,
 * and as a mutation without an idempotency key it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Category, CreateCategoryRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface CreateCategoryOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface CreateCategoryInput {
  input: CreateCategoryRequest;
}

export function createCategoryMutationOptions(
  options: CreateCategoryOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.categories.create(options.businessId ?? null),
    mutationFn: ({ input }: CreateCategoryInput) =>
      client.post<Category>("/v1/categories", input),
  });
}

export function useCreateCategory(options: CreateCategoryOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...createCategoryMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.categories.all(options.businessId ?? null),
      });
    },
  });
}
