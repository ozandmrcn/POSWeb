/*
 * `PATCH /v1/table-areas/{areaId}` renames an area (`TABLE_AREAS_UPDATE`).
 * `404` means it was deleted on another device.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TableArea, UpdateTableAreaRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { tableAreaKeys, tableKeys } from "../keys";
import type { TableAreaHookOptions } from "./use-list-table-areas";

export function useUpdateTableArea(options: TableAreaHookOptions = {}) {
  const client =
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession);
  const businessId = options.businessId ?? null;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: tableAreaKeys.update(businessId),
    mutationFn: ({
      areaId,
      input,
    }: {
      areaId: string;
      input: UpdateTableAreaRequest;
    }) => client.patch<TableArea>(`/v1/table-areas/${areaId}`, input),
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
