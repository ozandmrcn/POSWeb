/*
 * `POST /v1/table-areas/assign` puts tables into an area, or takes them out with
 * `areaId: null` (`TABLE_AREAS_ASSIGN`). All or nothing: one missing table or
 * area answers `404` and moves none. Repeating it is safe.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AssignTableAreaRequest, Table } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { tableAreaKeys, tableKeys } from "../keys";
import type { TableAreaHookOptions } from "./use-list-table-areas";

export function useAssignTableArea(options: TableAreaHookOptions = {}) {
  const client =
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession);
  const businessId = options.businessId ?? null;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: tableAreaKeys.assign(businessId),
    mutationFn: (input: AssignTableAreaRequest) =>
      client.post<{ data: Table[] }>("/v1/table-areas/assign", input),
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
