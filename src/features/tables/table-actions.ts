/*
 * Which permission each action in the "…" menu of a table needs, and how a
 * refused action is explained. The backend decides, so every `403` is still
 * handled.
 */
import {
  mayUser,
  type PermissionHolder,
} from "@/features/permissions/may-user";
import { ApiError } from "@/lib/api/client";
import type { PermissionKey } from "@/lib/api/types";

const ACTION_PERMISSIONS = {
  pay: ["BILLS_PAYMENT"],
  // Quick pay takes the rest and closes the table in one step.
  quickPay: ["BILLS_PAYMENT", "BILLS_CLOSE"],
  cancelBill: ["BILLS_CANCEL"],
  printReceipt: ["RECEIPTS_CREATE"],
  moveTable: ["BILLS_MOVE"],
  mergeTables: ["TABLES_LINK"],
  separateTables: ["TABLES_LINK"],
  transferBill: ["BILLS_MERGE"],
  sendToKitchen: ["BILLS_SEND_KITCHEN"],
  eInvoice: ["INVOICES_WRITE"],
  editAction: ["TABLES_WRITE"],
  deleteConfirmAction: ["TABLES_WRITE"],
} as const satisfies Record<string, readonly PermissionKey[]>;

export type TableAction = keyof typeof ACTION_PERMISSIONS;

export function mayUseTableAction(
  me: PermissionHolder,
  action: TableAction,
): boolean {
  return mayUser(me, ...ACTION_PERMISSIONS[action]);
}

/** Translation key (`TablesPage`) of a definite refusal, or the fallback. */
export function tableActionErrorKey<Fallback extends string>(
  error: unknown,
  fallback: Fallback,
) {
  if (!(error instanceof ApiError)) return fallback;
  switch (error.code) {
    case "VERSION_CONFLICT":
      return "versionConflict" as const;
    case "TABLES_LINKED":
      return "tablesLinked" as const;
    case "TABLE_OCCUPIED":
      return "tableOccupied" as const;
    default:
      return error.status === 403 ? ("writeDenied" as const) : fallback;
  }
}
