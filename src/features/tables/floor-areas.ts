/*
 * Which area tabs the floor shows and which tables belong to each
 * (docs/POS-OPERATING-SYSTEM-DESIGN.md, "Table areas"). "All" is not a record of
 * the backend: it exists only while a listed table has no area, so a cafe that
 * sorted every table sees its areas alone.
 */
import type { Table, TableArea } from "@/lib/api/types";

/** `id` is null for "All"; names may repeat, so tabs are told apart by id. */
export interface FloorTab {
  id: string | null;
  name: string | null;
  count: number;
}

/**
 * The known area of a table. The table and area lists arrive separately, so a
 * table can still name an area that was just deleted: that is no area.
 */
export function areaOf(
  table: Pick<Table, "areaId">,
  areas: ReadonlyMap<string, TableArea>,
): TableArea | null {
  return (table.areaId && areas.get(table.areaId)) || null;
}

export const areasById = (areas: readonly TableArea[]) =>
  new Map(areas.map((area) => [area.id, area]));

export function floorTabs(
  tables: readonly Table[],
  areas: readonly TableArea[],
): FloorTab[] {
  const known = areasById(areas);
  const counts = new Map<string | null, number>();
  for (const table of tables) {
    const id = areaOf(table, known)?.id ?? null;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [
    ...(counts.has(null)
      ? [{ id: null, name: null, count: tables.length }]
      : []),
    ...areas.map(({ id, name }) => ({ id, name, count: counts.get(id) ?? 0 })),
  ];
}

/** The tab of the address, or the first one when it does not exist (any more). */
export const selectedTab = (
  tabs: readonly FloorTab[],
  areaId: string | null,
): FloorTab | null => tabs.find((tab) => tab.id === areaId) ?? tabs[0] ?? null;

/**
 * Tables of a tab. A linked group is one card, so all its members come along
 * when one of them is in the area.
 */
export function tablesOfTab(
  tables: readonly Table[],
  areaId: string | null,
): readonly Table[] {
  if (areaId === null) return tables;
  const groupIds = new Set(
    tables.flatMap((table) =>
      table.areaId === areaId && table.group ? [table.group.id] : [],
    ),
  );
  return tables.filter(
    (table) =>
      table.areaId === areaId ||
      Boolean(table.group && groupIds.has(table.group.id)),
  );
}

/** Area names of some tables, each area once; null stands for "no area". */
export function areaNamesOf(
  tables: readonly Pick<Table, "areaId">[],
  areas: ReadonlyMap<string, TableArea>,
): (string | null)[] {
  const seen = new Map<string | null, string | null>();
  for (const table of tables) {
    const area = areaOf(table, areas);
    seen.set(area?.id ?? null, area?.name ?? null);
  }
  return [...seen.values()];
}
