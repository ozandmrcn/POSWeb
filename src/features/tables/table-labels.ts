/*
 * Table names with their area in front: "Terrace · Table 1". Two areas can both
 * have a "Table 1", so a bare name is not enough where a table is chosen,
 * printed or logged.
 */
import type { Table, TableArea } from "@/lib/api/types";
import { areaOf } from "./floor-areas";

export interface NamedTable {
  name: string;
  /** Null without an area; the name then stands alone. */
  areaName: string | null;
}

export const tableLabel = ({ name, areaName }: NamedTable) =>
  areaName ? `${areaName} · ${name}` : name;

/**
 * "Terrace · Table 1 + Table 2" while all share an area, and the area of each
 * one when they differ. Tables without an area then come first: after "Terrace
 * · Table 1" a bare name would read as another terrace table. Null when nothing
 * is named.
 */
export function joinTableLabels(
  tables: readonly NamedTable[],
  separator = " + ",
): string | null {
  if (tables.length === 0) return null;
  const [first, ...rest] = tables;
  return rest.every((table) => table.areaName === first!.areaName)
    ? tableLabel({
        name: tables.map((table) => table.name).join(separator),
        areaName: first!.areaName,
      })
    : [
        ...tables.filter((table) => !table.areaName),
        ...tables.filter((table) => table.areaName),
      ]
        .map(tableLabel)
        .join(separator);
}

export function namedTables(
  tables: readonly Table[],
  areas: ReadonlyMap<string, TableArea>,
): Map<string, NamedTable> {
  return new Map(
    tables.map((table) => [
      table.id,
      { name: table.name, areaName: areaOf(table, areas)?.name ?? null },
    ]),
  );
}
