/*
 * Hooks for `GET /v1/permissions/roles` and `PUT /v1/permissions/roles/{role}`
 * (Web PLAN 16.1).
 *
 * The backend exposes role reads only as the list endpoint
 * `GET /v1/permissions/roles` (no single-role GET exists in OpenAPI). Both
 * CASHIER and WAITER share that cached query via `permissionKeys.roles` and
 * pick their entry with `select`. Updates go to
 * `PUT /v1/permissions/roles/{role}`. Both endpoints are owner-only: `403` is
 * returned to anyone else, and mutations invalidate the role list cache.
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
  RolePermissionsListResponse,
  UpdateRolePermissionsRequest,
  StaffRole,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { permissionKeys } from "../keys";

export interface RolePermissionHookOptions extends PermissionHookOptions {
  role: StaffRole;
}

function roleUrl(role: StaffRole): string {
  return `/v1/permissions/roles/${role}`;
}

function getRoleContext(options: RolePermissionHookOptions) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
  };
}

export function rolePermissionsListQueryOptions(
  options: PermissionHookOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: permissionKeys.roles(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<RolePermissionsListResponse>("/v1/permissions/roles", {
            signal,
          }),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

export function rolePermissionsQueryOptions(
  options: RolePermissionHookOptions,
) {
  return queryOptions({
    ...rolePermissionsListQueryOptions(options),
    select: (response): RolePermissionConfig =>
      response.builtInRoles.find((entry) => entry.role === options.role) ?? {
        role: options.role,
        permissions: [],
        enforceWorkingHours: false,
        isCustomized: false,
      },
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
      // The roles section on /staff reads the same built-in roles.
      queryClient.invalidateQueries({
        queryKey: ["business", options.businessId ?? null, "staff"],
      });
      queryClient.invalidateQueries({
        queryKey: permissionKeys.roles(options.businessId ?? null),
      });
    },
  });
}
