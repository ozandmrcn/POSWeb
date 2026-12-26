/*
 * Role management endpoint hooks (Web PLAN 26.1).
 *
 * Built-in role templates and custom roles can only be listed, created,
 * updated and deleted by the business owner. These hooks mirror the
 * `/v1/roles` OpenAPI contract; backend authorization stays authoritative and
 * every `403`/`409` is surfaced by the callers. Mutation keys carry only the
 * business slot so cache invalidation cannot leak across tenants.
 */
"use client";

import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  CreateRoleRequest,
  CustomRole,
  ListRolesResponse,
  UpdateRoleRequest,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { staffKeys } from "../keys";

export interface RoleHookOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

function getContext(options: RoleHookOptions) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
  };
}

export function listRolesQueryOptions(options: RoleHookOptions = {}) {
  const { manager, client } = getContext(options);
  return queryOptions({
    queryKey: staffKeys.roles(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<ListRolesResponse>("/v1/roles", { signal }),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

export function useListRoles(options: RoleHookOptions = {}) {
  return useQuery({
    ...listRolesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function useCreateRole(options: RoleHookOptions = {}) {
  const { client } = getContext(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: staffKeys.role(businessId),
      mutationFn: (input: CreateRoleRequest) =>
        client.post<CustomRole>("/v1/roles", input),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: staffKeys.all(businessId),
        }),
    }),
  );
}

export function useUpdateRole(options: RoleHookOptions = {}) {
  const { client } = getContext(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: staffKeys.role(businessId),
      mutationFn: ({
        roleId,
        input,
      }: {
        roleId: string;
        input: UpdateRoleRequest;
      }) => client.patch<CustomRole>(`/v1/roles/${roleId}`, input),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: staffKeys.all(businessId),
        }),
    }),
  );
}

export function useDeleteRole(options: RoleHookOptions = {}) {
  const { client } = getContext(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: staffKeys.role(businessId),
      mutationFn: (roleId: string) =>
        client.delete<void>(`/v1/roles/${roleId}`),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: staffKeys.all(businessId),
        }),
    }),
  );
}
