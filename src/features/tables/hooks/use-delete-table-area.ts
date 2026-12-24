/*
 * `DELETE /v1/table-areas/{areaId}` removes an area (`TABLE_AREAS_DELETE`). Its
 * tables stay and have no area afterwards, so the tables are refetched too.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { tableAreaKeys, tableKeys } from "../keys";
import type { TableAreaHookOptions } from "./use-list-table-areas";

export function useDeleteTableArea(options: TableAreaHookOptions = {}) {
  const client =
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession);
  const businessId = options.businessId ?? null;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: tableAreaKeys.delete(businessId),
    mutationFn: ({ areaId }: { areaId: string }) =>
      client.delete<void>(`/v1/table-areas/${areaId}`),
    // Also after a refusal: `404` means the list on this screen is out of date.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: tableAreaKeys.all(businessId),
        }),
        queryClient.invalidateQueries({ queryKey: tableKeys.all(businessId) }),
      ]),
  });
}
