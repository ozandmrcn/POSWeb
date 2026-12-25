/*
 * Tenant-aware query keys for permissions, roles and working-hours data
 * (Web PLAN 16.1).
 *
 * The active business is part of every key so a business switch cannot show
 * cached permission configuration from the previous tenant.
 */
import type { StaffRole } from "@/lib/api/types";

export interface PermissionKeyOptions {
  role: StaffRole;
}

export const permissionKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "permissions"] as const,
  catalog: (businessId: string | null) =>
    [...permissionKeys.all(businessId), "catalog"] as const,
  roles: (businessId: string | null) =>
    [...permissionKeys.all(businessId), "roles"] as const,
  role: (businessId: string | null, options: PermissionKeyOptions) =>
    [...permissionKeys.roles(businessId), options.role] as const,
  workingHours: (businessId: string | null) =>
    [...permissionKeys.all(businessId), "working-hours"] as const,
  memberPermissions: (businessId: string | null, staffMemberId: string) =>
    [...permissionKeys.all(businessId), "members", staffMemberId] as const,
};
