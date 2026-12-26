/*
 * Zod validation schemas for the permissions endpoints (Web PLAN 16.1).
 *
 * They mirror the backend request contracts so forms fail fast with
 * translated messages. Backend decisions remain authoritative: every
 * `400`/`403`/`404`/`409` from the server is still mapped and shown.
 *
 * `PERMISSION_KEYS` mirrors the schema enum used by
 * `PermissionCatalogItemDto.key`, `RolePermissionConfigDto.permissions`,
 * `UpdateRolePermissionsRequestDto.permissions`,
 * `MemberPermissionsDto.{permissionsOverride,effectivePermissions}` and
 * `UpdateMemberPermissionsRequestDto.permissionsOverride`. A backend change
 * to the key list fails the `satisfies` check here.
 */

import { z } from "zod";
import type { PermissionKey } from "@/lib/api/types";

export const PERMISSION_KEYS = [
  "TABLES_READ",
  "TABLES_WRITE",
  "TABLES_LINK",
  "TABLE_AREAS_CREATE",
  "TABLE_AREAS_UPDATE",
  "TABLE_AREAS_DELETE",
  "TABLE_AREAS_REORDER",
  "TABLE_AREAS_ASSIGN",
  "CATALOG_READ",
  "CATALOG_WRITE",
  "STOCK_READ",
  "STOCK_ADJUST",
  "QR_MENUS_READ",
  "QR_MENUS_WRITE",
  "BILLS_READ",
  "BILLS_OPEN",
  "BILLS_ADD_ITEMS",
  "BILLS_REMOVE_ITEMS",
  "BILLS_SEND_KITCHEN",
  "BILLS_MOVE",
  "BILLS_MERGE",
  "BILLS_DISCOUNT",
  "BILLS_PAYMENT",
  "BILLS_VOID_PAYMENT",
  "BILLS_CLOSE",
  "BILLS_CANCEL",
  "RECEIPTS_READ",
  "RECEIPTS_CREATE",
  "RECEIPTS_REPRINT",
  "FISCAL_READ",
  "FISCAL_WRITE",
  "INVOICES_READ",
  "INVOICES_WRITE",
  "TABLE_REQUESTS_READ",
  "TABLE_REQUESTS_CREATE",
  "TABLE_REQUESTS_HANDLE",
  "TABLE_ACTIVITY_READ",
  "REPORTS_READ",
  "PRINTERS_MANAGE",
  "TABLES_REORDER",
  "ORDERS_READ",
  "ORDERS_UPDATE",
  "STAFF_PHONES_READ",
  "NOTIFICATIONS_SEND",
  "SHARE_CODES_CREATE",
  "SHARE_CODES_IMPORT",
  "SHIFTS_READ",
  "QR_MENUS_DESIGN",
] as const satisfies PermissionKey[];

export type PermissionKeySchema = (typeof PERMISSION_KEYS)[number];

export const permissionKeySchema = z.union(
  PERMISSION_KEYS.map((key) => z.literal(key)),
);

/** HH:mm in 24h format, as accepted by the working-hours endpoints. */
const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;

export const workingHoursSchema = z
  .object({
    enabled: z.boolean(),
    startTime: z.string().regex(hhmm).optional().nullable(),
    endTime: z.string().regex(hhmm).optional().nullable(),
    daysOfWeek: z.array(z.number().int().min(1).max(7)).optional().nullable(),
  })
  .refine(
    (data) => {
      if (!data.enabled) return true;
      return (
        Boolean(data.startTime) &&
        Boolean(data.endTime) &&
        Array.isArray(data.daysOfWeek) &&
        data.daysOfWeek.length > 0
      );
    },
    {
      message:
        "Start time, end time and at least one weekday are required when working hours are enabled.",
      path: ["startTime"],
    },
  );

export type WorkingHoursValues = z.infer<typeof workingHoursSchema>;

export const rolePermissionsSchema = z.object({
  permissions: z.array(permissionKeySchema),
  enforceWorkingHours: z.boolean().optional(),
});

export type RolePermissionsValues = z.infer<typeof rolePermissionsSchema>;

export const memberPermissionsSchema = z.object({
  permissionsOverride: permissionKeySchema.array().nullable().optional(),
  bypassWorkingHours: z.boolean().optional(),
});

export type MemberPermissionValues = z.infer<typeof memberPermissionsSchema>;
