/*
 * What a role may do in the "…" menu of a table, and how a refused action is
 * explained. The backend decides (`/v1/auth/me` does not return the effective
 * permissions), so these are its role defaults and every `403` is still
 * handled.
 */
import { ApiError } from "@/lib/api/client";

/** Actions a waiter has by default; everything else is OWNER/CASHIER. */
const WAITER_ACTIONS: readonly string[] = [
  "mergeTables",
  "separateTables",
  "sendToKitchen",
];

export function mayUseTableAction(
  role: string | null | undefined,
  action: string,
): boolean {
  if (role === "OWNER" || role === "CASHIER") return true;
  return role === "WAITER" && WAITER_ACTIONS.includes(action);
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
