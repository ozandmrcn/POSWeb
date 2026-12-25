/*
 * Table ordering model (Web PLAN 21.2). A reorder unit is a linked-table
 * group (its members move together) or a single table, in API order. The
 * saved order is a flat table-id list, so a group is emitted at its first
 * member followed by its other ids. Hidden tables (an area tab) keep their
 * slots in that list: moving a visible unit reorders only the visible
 * subsequence and writes it back into the full list, so a save never drops a
 * hidden table or silently reorders it.
 */

import type { Table } from "@/lib/api/types";

export type ReorderUnit =
  | { key: string; kind: "group"; groupId: string; members: Table[] }
  | { key: string; kind: "single"; table: Table };

export function buildReorderUnits(tables: readonly Table[]): ReorderUnit[] {
  const byId = new Map(tables.map((table) => [table.id, table]));
  const units: ReorderUnit[] = [];
  const seen = new Set<string>();
  for (const table of tables) {
    if (table.group) {
      if (seen.has(table.group.id)) continue;
      seen.add(table.group.id);
      const members = table.group.tableIds
        .map((id) => byId.get(id))
        .filter((member): member is Table => member !== undefined);
      if (members.length > 0) {
        units.push({
          key: table.group.id,
          kind: "group",
          groupId: table.group.id,
          members,
        });
      }
      continue;
    }
    if (seen.has(table.id)) continue;
    seen.add(table.id);
    units.push({ key: table.id, kind: "single", table });
  }
  return units;
}

/** The units to show, in the user's order, skipping tables hidden by the area tab. */
export function visibleUnitsFor(
  units: readonly ReorderUnit[],
  orderedIds: readonly string[],
  shownIds: ReadonlySet<string>,
): ReorderUnit[] {
  const visible: ReorderUnit[] = [];
  const emitted = new Set<string>();
  for (const id of orderedIds) {
    const unit = units.find((candidate) =>
      candidate.kind === "group"
        ? candidate.members.some((member) => member.id === id)
        : candidate.table.id === id,
    );
    if (!unit || emitted.has(unit.key)) continue;
    const shown =
      unit.kind === "group"
        ? unit.members.every((member) => shownIds.has(member.id))
        : shownIds.has(unit.table.id);
    if (!shown) continue;
    visible.push(unit);
    emitted.add(unit.key);
  }
  return visible;
}

/**
 * Moves one visible unit within the visible subsequence and writes it back
 * into the full id list: hidden tables keep their exact positions and
 * relative order, so a save never drops them or reorders them by accident.
 */
export function reorderVisibleUnits(
  orderedIds: readonly string[],
  visible: readonly ReorderUnit[],
  from: number,
  to: number,
): string[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= visible.length ||
    to >= visible.length
  ) {
    return [...orderedIds];
  }
  const reordered = [...visible];
  const moved = reordered.splice(from, 1)[0];
  if (!moved) return [...orderedIds];
  reordered.splice(to, 0, moved);
  const nextVisible = reordered.flatMap((unit) =>
    unit.kind === "group"
      ? unit.members.map((member) => member.id)
      : [unit.table.id],
  );
  const visibleIds = new Set(nextVisible);
  let cursor = 0;
  return orderedIds.map((id) => {
    if (!visibleIds.has(id)) return id;
    const next = nextVisible[cursor];
    cursor += 1;
    return next ?? id;
  });
}
