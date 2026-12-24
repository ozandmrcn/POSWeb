/*
 * Title of a table screen: the table's own name, or "Table 1 + Table 20" while
 * it is linked. A table only knows the ids of its group, so the floor list is
 * loaded for the names, and only then.
 */
"use client";

import { joinTableNames } from "@/features/bills/bill-display";
import type { Table } from "@/lib/api/types";
import { useListTables } from "./use-list-tables";

export function useJoinedTableName(
  table: Table | undefined,
  businessId: string | null,
): string | null {
  const group = table?.group ?? null;
  const tables = useListTables({
    businessId,
    enabled: Boolean(businessId && group),
    limit: "all",
  });
  if (!table) return null;
  if (!group || !tables.data) return table.name;
  const names = new Map(tables.data.data.map((item) => [item.id, item.name]));
  return joinTableNames(group.tableIds, names) ?? table.name;
}
