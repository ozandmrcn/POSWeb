/*
 * `PUT /v1/tables/order` saves the order of all tables (`TABLES_REORDER`).
 * The body names every table id exactly once; missing, extra, unknown or
 * duplicate ids answer `409 CONFLICT` and change nothing. On success every
 * cached table list takes the returned order at once; the tables are refetched
 * after success and refusal alike, and the mutation resolves after that.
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
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  const businessId = options.businessId ?? null;
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: tableKeys.reorder(businessId),
    mutationFn: (input: ReorderTablesRequest) =>
      manager.withSessionRetry(
        () => client.put<ReorderTablesResponse>("/v1/tables/order", input),
        { method: "PUT" },
      ),
    onSuccess: ({ data }) => {
      const saved = new Map(data.map((table, index) => [table.id, index]));
      // Lists differ by page and filter, so each keeps its own rows and only
      // takes the new order.
      queryClient.setQueriesData<{ data: Table[] }>(
        { queryKey: [...tableKeys.all(businessId), "list"] },
        (current) =>
          current && {
            ...current,
            data: current.data
              .map((table) => ({
                ...table,
                sortOrder: saved.get(table.id) ?? table.sortOrder,
              }))
              .sort((a, b) => a.sortOrder - b.sortOrder),
          },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: tableKeys.all(businessId),
      }),
  });
}
