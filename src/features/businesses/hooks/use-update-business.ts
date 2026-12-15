/*
 * Rename-business mutation hook (Web PLAN 3.1c, decision D7).
 *
 * `PATCH /v1/businesses/{businessId}` renames a business (trimmed name,
 * 2-120 — the same rule as create); only an active owner of an open
 * business may rename, and the backend answers 403/409 otherwise. The
 * hook itself has no screen in 3.4 (switching needs no rename UI); it
 * exists so the endpoint has exactly one typed home, mirroring the other
 * business hooks. On success the detail and list caches are invalidated
 * so every screen shows the new name. It issues no tokens, so it calls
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
import type { OwnedBusiness, UpdateBusinessRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { businessKeys } from "../keys";

export interface UpdateBusinessOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface UpdateBusinessInput {
  businessId: string;
  input: UpdateBusinessRequest;
}

export function updateBusinessMutationOptions(
  options: UpdateBusinessOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: businessKeys.update(options.businessId ?? null),
    mutationFn: ({ businessId, input }: UpdateBusinessInput) =>
      client.patch<OwnedBusiness>(`/v1/businesses/${businessId}`, input),
  });
}

export function useUpdateBusiness(options: UpdateBusinessOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...updateBusinessMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: businessKeys.detail(
          options.businessId ?? variables.businessId,
          variables.businessId,
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: businessKeys.list(options.businessId ?? null),
      });
    },
  });
}
