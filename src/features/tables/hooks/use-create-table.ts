/*
 * Create-table mutation hook (Web PLAN 3.1e, decision D7).
 *
 * `POST /v1/tables` creates a floor-plan table. The form enforces the
 * schema limits (name 1-80, optional seats 1-1000) for instant feedback;
 * the backend remains the authority and enforces role and access level
 * (403 otherwise). On success every table cache entry for the business
 * is invalidated so list and detail screens refetch. It issues no
 * tokens, so it calls the backend directly with the
 * session-authenticated client, and as a mutation without an idempotency
 * key it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Table, CreateTableRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "../keys";

export interface CreateTableOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface CreateTableInput {
  input: CreateTableRequest;
}

export function createTableMutationOptions(options: CreateTableOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: tableKeys.create(options.businessId ?? null),
    mutationFn: ({ input }: CreateTableInput) =>
      client.post<Table>("/v1/tables", input),
  });
}

export function useCreateTable(options: CreateTableOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...createTableMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: tableKeys.all(options.businessId ?? null),
      });
    },
  });
}
