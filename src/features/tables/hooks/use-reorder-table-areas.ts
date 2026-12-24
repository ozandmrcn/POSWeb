/*
 * `PUT /v1/table-areas/order` saves the order of the tabs (`TABLE_AREAS_REORDER`).
 * The body names every area exactly once; a list that is out of date answers
 * `409 CONFLICT`, so the areas are refetched after a refusal as well.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  ListTableAreasResponse,
  ReorderTableAreasRequest,
  TableArea,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { tableAreaKeys } from "../keys";
import type { TableAreaHookOptions } from "./use-list-table-areas";

export function useReorderTableAreas(options: TableAreaHookOptions = {}) {
  const client =
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession);
  const businessId = options.businessId ?? null;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: tableAreaKeys.reorder(businessId),
    mutationFn: (input: ReorderTableAreasRequest) =>
      client.put<{ data: TableArea[] }>("/v1/table-areas/order", input),
    // The next move must start from the saved order, not from the old one.
    onSuccess: ({ data }) =>
      queryClient.setQueryData<ListTableAreasResponse>(
        tableAreaKeys.list(businessId),
        { data, meta: { nextCursor: null, hasMore: false } },
      ),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: tableAreaKeys.all(businessId),
      }),
  });
}
