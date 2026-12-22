/*
 * Hooks for `GET/PUT /v1/permissions/working-hours` (Web PLAN 16.1).
 *
 * Configures optional business working hours, evaluated in the business
 * timezone. Viewing and editing are owner-only (`403` otherwise). The read
 * is replayable after a 401; the write invalidates the working-hours key so
 * editors and any role enforcers see the saved config.
 */
"use client";

import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { PermissionHookOptions } from "./use-get-permission-catalog";
import type {
  UpdateWorkingHoursRequest,
  WorkingHoursConfig,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { permissionKeys } from "../keys";

type WorkingHoursHookOptions = PermissionHookOptions;

function getWorkingHoursContext(options: WorkingHoursHookOptions) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
  };
}

export function workingHoursQueryOptions(
  options: WorkingHoursHookOptions = {},
) {
  const { manager, client } = getWorkingHoursContext(options);
  return queryOptions({
    queryKey: permissionKeys.workingHours(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<WorkingHoursConfig>("/v1/permissions/working-hours", {
            signal,
          }),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

export function useGetWorkingHours(options: WorkingHoursHookOptions = {}) {
  return useQuery({
    ...workingHoursQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function useUpdateWorkingHours(options: WorkingHoursHookOptions = {}) {
  const context = getWorkingHoursContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: permissionKeys.workingHours(options.businessId ?? null),
    mutationFn: (input: UpdateWorkingHoursRequest) =>
      context.client.put<WorkingHoursConfig>(
        "/v1/permissions/working-hours",
        input,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: permissionKeys.workingHours(options.businessId ?? null),
      });
    },
  });
}
