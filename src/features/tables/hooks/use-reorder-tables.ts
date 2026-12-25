/*
 * `PUT /v1/tables/order` saves the order of all tables (`TABLES_REORDER`).
 * The body names every table id exactly once; missing, extra, unknown or
 * duplicate ids answer `409 CONFLICT` and change nothing. On success the
 * table list cache is seeded with the returned order and invalidated on
 * settlement so the next read reflects the authoritative state.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  ReorderTablesRequest,
  ReorderTablesResponse,
  Table,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "../keys";

export interface ReorderTablesHookOptions {
  client?: ReturnType<typeof createAuthenticatedClient>;
  manager?: SessionManager;
  businessId?: string | null;
}

export function useReorderTables(options: ReorderTablesHookOptions = {}) {
  const client =
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession);
  const businessId = options.businessId ?? null;
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: tableKeys.reorder(businessId),
    mutationFn: (input: ReorderTablesRequest) =>
      client.put<ReorderTablesResponse>("/v1/tables/order", input),
    onSuccess: ({ data }) => {
      // Seed the list cache with the returned order so the UI updates
      // immediately; invalidation below confirms server state.
      queryClient.setQueryData(
        tableKeys.list(businessId),
        (current: { data: Table[]; meta: unknown } | undefined) =>
          current && Array.isArray(current.data)
            ? { ...current, data }
            : current,
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: tableKeys.all(businessId),
      }),
  });
}
