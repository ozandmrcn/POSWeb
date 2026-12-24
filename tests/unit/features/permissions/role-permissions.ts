/*
 * Default permissions per role, as the backend seeds them (POSBackend
 * `permissions.dto.ts`): only the owner manages table areas until the owner
 * gives that away.
 */
import { PERMISSION_KEYS } from "@/features/permissions/permissions-schemas";
import type { PermissionKey } from "@/lib/api/types";

export const DEFAULT_PERMISSIONS: Record<
  "OWNER" | "CASHIER" | "WAITER",
  PermissionKey[]
> = {
  OWNER: [...PERMISSION_KEYS],
  CASHIER: PERMISSION_KEYS.filter((key) => !key.startsWith("TABLE_AREAS_")),
  WAITER: [
    "TABLES_READ",
    "TABLES_LINK",
    "CATALOG_READ",
    "QR_MENUS_READ",
    "BILLS_READ",
    "BILLS_OPEN",
    "BILLS_ADD_ITEMS",
    "BILLS_REMOVE_ITEMS",
    "BILLS_SEND_KITCHEN",
    "RECEIPTS_READ",
    "TABLE_REQUESTS_READ",
    "TABLE_REQUESTS_CREATE",
  ],
};

export const staffMember = (
  role: keyof typeof DEFAULT_PERMISSIONS,
  ...extra: PermissionKey[]
) => ({
  userRole: role,
  permissions: [...DEFAULT_PERMISSIONS[role], ...extra],
});
