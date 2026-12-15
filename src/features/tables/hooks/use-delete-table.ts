/*
 * Delete-table mutation hook (Web PLAN 3.1e, decision D7).
 *
 * `DELETE /v1/tables/{tableId}` deletes a table and answers 204 with no
 * body. The backend enforces role and access level (403/404 otherwise;
 * a table that is still in use is rejected there too); the hook does not
 * decide. On success every table cache entry for the business is
 * invalidated. It issues no tokens, so it calls the backend directly
 * with the session-authenticated client, and as a mutation without an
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
import { tableKeys } from "../keys";

export interface DeleteTableOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface DeleteTableInput {
  tableId: string;
}

export function deleteTableMutationOptions(options: DeleteTableOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: tableKeys.delete(options.businessId ?? null),
    mutationFn: ({ tableId }: DeleteTableInput) =>
      client.delete<void>(`/v1/tables/${tableId}`),
  });
}

export function useDeleteTable(options: DeleteTableOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteTableMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: tableKeys.all(options.businessId ?? null),
      });
    },
  });
}
