/*
 * Hook for `PATCH /v1/staff-members/{id}/permissions` (Web PLAN 16.1).
 *
 * Sets per-member permission overrides or the working-hours bypass for a
 * staff member of the active business. Owner-only: targeting the business
 * owner answers `409`, an unknown member answers `404`, anyone else `403`.
 * The mutation invalidates that member's permission key so the editor
 * reflects the saved override.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PermissionHookOptions } from "./use-get-permission-catalog";
import type {
  MemberPermissions,
  UpdateMemberPermissionsRequest,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { permissionKeys } from "../keys";

export interface UpdateMemberPermissionHookOptions extends PermissionHookOptions {
  staffMemberId: string;
}

function getMemberPermissionContext(
  options: UpdateMemberPermissionHookOptions,
) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
  };
}

export function useUpdateStaffMemberPermissions(
  options: UpdateMemberPermissionHookOptions,
) {
  const context = getMemberPermissionContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: permissionKeys.memberPermissions(
      options.businessId ?? null,
      options.staffMemberId,
    ),
    mutationFn: (input: UpdateMemberPermissionsRequest) =>
      context.client.patch<MemberPermissions>(
        `/v1/staff-members/${options.staffMemberId}/permissions`,
        input,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: permissionKeys.memberPermissions(
          options.businessId ?? null,
          options.staffMemberId,
        ),
      });
    },
  });
}
