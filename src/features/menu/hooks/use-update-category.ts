/*
 * Update-category mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `PATCH /v1/categories/{categoryId}` renames or activates/deactivates a
 * category (name 1-80 in the OpenAPI schema). The backend enforces role
 * and access level (403/404 otherwise); the hook does not decide. On
 * success every category cache entry for the business is invalidated so
 * list and detail screens refetch. It issues no tokens, so it calls the
 * backend directly with the session-authenticated client, and as a
 * mutation without an idempotency key it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Category, UpdateCategoryRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface UpdateCategoryOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface UpdateCategoryInput {
  categoryId: string;
  input: UpdateCategoryRequest;
}

export function updateCategoryMutationOptions(
  options: UpdateCategoryOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.categories.update(options.businessId ?? null),
    mutationFn: ({ categoryId, input }: UpdateCategoryInput) =>
      client.patch<Category>(`/v1/categories/${categoryId}`, input),
  });
}

export function useUpdateCategory(options: UpdateCategoryOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...updateCategoryMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.categories.all(options.businessId ?? null),
      });
    },
  });
}
