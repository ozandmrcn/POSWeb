/*
 * Update-table mutation hook (Web PLAN 3.1e, decision D7).
 *
 * `PATCH /v1/tables/{tableId}` renames a table, changes its seat hint
 * (send `seats: null` to clear it) or activates/deactivates it. The
 * backend enforces role and access level (403/404 otherwise); the hook
 * does not decide. On success every table cache entry for the business
 * is invalidated so list and detail screens refetch. It issues no
 * tokens, so it calls the backend directly with the
 * session-authenticated client, and as a mutation without an idempotency
 * key it is never auto-replayed.
 *
 * Note: the generated `UpdateTableRequest.seats` type is
 * `Record<string, never> | null` because the backend schema declares
 * `seats` with `type: object` (snapshot quirk, same as `TableDto.seats`).
 * Callers must cast a numeric seat count; the runtime value is a number
 * either way. Regenerating from a fixed backend schema removes the cast.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Table, UpdateTableRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "../keys";

export interface UpdateTableOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface UpdateTableInput {
  tableId: string;
  input: UpdateTableRequest;
}

export function updateTableMutationOptions(options: UpdateTableOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: tableKeys.update(options.businessId ?? null),
    mutationFn: ({ tableId, input }: UpdateTableInput) =>
      client.patch<Table>(`/v1/tables/${tableId}`, input),
  });
}

export function useUpdateTable(options: UpdateTableOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...updateTableMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: tableKeys.all(options.businessId ?? null),
      });
    },
  });
}
