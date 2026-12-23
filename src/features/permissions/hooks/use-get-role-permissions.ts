/*
 * Hooks for `GET/PUT /v1/permissions/roles/{role}` (Web PLAN 16.1).
 *
 * Configures permissions and working-hours enforcement for the CASHIER or
 * WAITER role of the active business. Both endpoints are owner-only:
 * `403` is returned to anyone else, and the components map that to a
 * translated "owner only" message. Mutations invalidate the role list and
 * the edited role so the editors reflect the saved state.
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
  RolePermissionConfig,
  UpdateRolePermissionsRequest,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { permissionKeys } from "../keys";

export interface RolePermissionHookOptions extends PermissionHookOptions {
  role: "CASHIER" | "WAITER";
}

function roleUrl(role: "CASHIER" | "WAITER"): string {
  return `/v1/permissions/roles/${role}`;
}

function getRoleContext(options: RolePermissionHookOptions) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
  };
}

export function rolePermissionsQueryOptions(
  options: RolePermissionHookOptions,
) {
  const { manager, client } = getRoleContext(options);
  return queryOptions({
    queryKey: permissionKeys.role(options.businessId ?? null, {
      role: options.role,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<RolePermissionConfig>(roleUrl(options.role), { signal }),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

export function useGetRolePermissions(options: RolePermissionHookOptions) {
  return useQuery({
    ...rolePermissionsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function useUpdateRolePermissions(options: RolePermissionHookOptions) {
  const context = getRoleContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: permissionKeys.role(options.businessId ?? null, {
      role: options.role,
    }),
    mutationFn: (input: UpdateRolePermissionsRequest) =>
      context.client.put<RolePermissionConfig>(roleUrl(options.role), input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: permissionKeys.roles(options.businessId ?? null),
      });
      queryClient.invalidateQueries({
        queryKey: permissionKeys.role(options.businessId ?? null, {
          role: options.role,
        }),
      });
    },
  });
}
