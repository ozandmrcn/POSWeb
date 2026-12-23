/* Display helpers for bill fields the generated schema types too loosely. */
import type { Bill } from "@/lib/api/types";

/** Who opened the bill; null for old bills without a recorded name. */
export function billOpenerName(bill: Bill | null | undefined): string | null {
  const name: unknown = bill?.openedByUserName;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

/**
 * Every table a bill serves. An open bill of linked tables serves all of them
 * while `tableId` names only one, so a table's bill must be found through this.
 * Empty for counter and takeaway bills.
 */
export function billTableIds(bill: Bill): readonly string[] {
  if (bill.tableIds?.length) return bill.tableIds;
  const tableId: unknown = bill.tableId;
  return typeof tableId === "string" ? [tableId] : [];
}

/** "Table 1 + Table 20"; null when no name is known. */
export function joinTableNames(
  tableIds: readonly string[],
  names: ReadonlyMap<string, string>,
): string | null {
  return (
    tableIds.flatMap((tableId) => names.get(tableId) ?? []).join(" + ") || null
  );
}

/** Open bills by table id; linked tables all lead to their shared bill. */
export function billsByTable(bills: readonly Bill[]): Map<string, Bill> {
  return new Map(
    bills.flatMap((bill) =>
      billTableIds(bill).map((tableId) => [tableId, bill] as const),
    ),
  );
}

/**
 * Fully paid but not closed yet, from the amounts the backend returned. A new
 * order on the table raises the remaining amount and ends this state.
 */
export function isBillPaid(bill: Bill | undefined): boolean {
  return Boolean(
    bill && bill.paidTotalKurus > 0 && bill.remainingTotalKurus <= 0,
  );
}
