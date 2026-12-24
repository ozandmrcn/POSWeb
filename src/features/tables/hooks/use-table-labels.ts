/*
 * Labels of the given tables with their current area, for pickers and the
 * kitchen ticket. While the areas load, or when they cannot be loaded, the
 * bare names are used: choosing a table must not wait for them.
 */
"use client";

import { useMemo } from "react";
import type { Table } from "@/lib/api/types";
import { areasById } from "../floor-areas";
import { joinTableLabels, namedTables, tableLabel } from "../table-labels";
import { useListTableAreas } from "./use-list-table-areas";

export function useTableLabels(
  tables: readonly Table[],
  businessId: string | null,
) {
  const areas = useListTableAreas({
    businessId,
    enabled: Boolean(businessId),
  });
  const areaRows = areas.data?.data;
  return useMemo(() => {
    const named = namedTables(tables, areasById(areaRows ?? []));
    return {
      /** Label by table id. */
      labels: new Map(
        [...named].map(([id, table]) => [id, tableLabel(table)] as const),
      ),
      /** Label of tables that share a bill; null when none is known. */
      joinLabels: (tableIds: readonly string[]) =>
        joinTableLabels(tableIds.flatMap((id) => named.get(id) ?? [])),
    };
  }, [areaRows, tables]);
}
