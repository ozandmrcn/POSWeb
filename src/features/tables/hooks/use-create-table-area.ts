/*
 * `POST /v1/table-areas` adds an area at the end of the order
 * (`TABLE_AREAS_CREATE`). Names may repeat, so there is no duplicate error.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateTableAreaRequest, TableArea } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { tableAreaKeys } from "../keys";
import type { TableAreaHookOptions } from "./use-list-table-areas";

export function useCreateTableArea(options: TableAreaHookOptions = {}) {
  const client =
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession);
  const businessId = options.businessId ?? null;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: tableAreaKeys.create(businessId),
    mutationFn: (input: CreateTableAreaRequest) =>
      client.post<TableArea>("/v1/table-areas", input),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: tableAreaKeys.all(businessId),
      }),
  });
}
