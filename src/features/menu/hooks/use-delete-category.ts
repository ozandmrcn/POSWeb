/*
 * Delete-category mutation hook (Web PLAN 3.1d, decision D7).
 *
 * `DELETE /v1/categories/{categoryId}` deletes an empty category and
 * answers 204 with no body. The backend enforces role and access level
 * (403/404, and 409 while the category still has products); the hook does
 * not decide. On success every category cache entry for the business is
 * invalidated. It issues no tokens, so it calls the backend directly with
 * the session-authenticated client, and as a mutation without an
 * idempotency key it is never auto-replayed.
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

export interface DeleteCategoryOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface DeleteCategoryInput {
  categoryId: string;
}

export function deleteCategoryMutationOptions(
  options: DeleteCategoryOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.categories.delete(options.businessId ?? null),
    mutationFn: ({ categoryId }: DeleteCategoryInput) =>
      client.delete<void>(`/v1/categories/${categoryId}`),
  });
}

export function useDeleteCategory(options: DeleteCategoryOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteCategoryMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.categories.all(options.businessId ?? null),
      });
    },
  });
}
