/*
 * The floor as an ordered list of units (Web PLAN 21). A unit is one card: a
 * single table, or linked tables that share a frame and move together. A group
 * sits where its first member is in the saved order, so the floor and the
 * reorder mode show the same thing.
 *
 * The order is saved as a flat list of every table id. An area tab only hides
 * units: a move reorders the visible ones among their own positions and leaves
 * the hidden ones exactly where they are.
 */

import type { Table } from "@/lib/api/types";

export interface FloorUnit {
  /** The group id of linked tables, otherwise the table id. */
  key: string;
  isGroup: boolean;
  /** One table, or the members in the order of the group. */
  members: Table[];
}

/** Units in the order of `tables` (the API order). */
export function buildFloorUnits(tables: readonly Table[]): FloorUnit[] {
  const byId = new Map(tables.map((table) => [table.id, table]));
  const grouped = new Set<string>();
  const units: FloorUnit[] = [];
  for (const table of tables) {
    const group = table.group;
    if (!group) {
      units.push({ key: table.id, isGroup: false, members: [table] });
      continue;
    }
    if (grouped.has(group.id)) continue;
    grouped.add(group.id);
    units.push({
      key: group.id,
      isGroup: true,
      members: group.tableIds.flatMap((id) => byId.get(id) ?? []),
    });
  }
  return units;
}

/**
 * `units` arranged as the draft `keys` says. A unit the draft does not know
 * (a table added meanwhile) goes to the end; a key without a unit is ignored.
 */
export function orderUnits(
  units: readonly FloorUnit[],
  keys: readonly string[] | null,
): FloorUnit[] {
  if (!keys) return [...units];
  const rank = new Map(keys.map((key, index) => [key, index]));
  const rankOf = (unit: FloorUnit) => rank.get(unit.key) ?? keys.length;
  return [...units].sort((a, b) => rankOf(a) - rankOf(b));
}

/**
 * Moves the unit `fromKey` to the place of `toKey`, both among the visible
 * units, and answers the keys of all units. Hidden units keep their positions.
 */
export function moveUnit(
  units: readonly FloorUnit[],
  visibleKeys: readonly string[],
  fromKey: string,
  toKey: string,
): string[] {
  const keys = units.map((unit) => unit.key);
  const from = visibleKeys.indexOf(fromKey);
  const to = visibleKeys.indexOf(toKey);
  if (from < 0 || to < 0 || from === to) return keys;
  const moved = [...visibleKeys];
  moved.splice(from, 1);
  moved.splice(to, 0, fromKey);
  const visible = new Set(visibleKeys);
  let next = 0;
  return keys.map((key) => (visible.has(key) ? moved[next++]! : key));
}

/** The body of `PUT /v1/tables/order`: every table once. */
export function tableIdsOf(units: readonly FloorUnit[]): string[] {
  return units.flatMap((unit) => unit.members.map((table) => table.id));
}

/** Where a tile is on screen. */
export interface TileBox {
  key: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The tile above or below `key`: in the nearest row on that side, the one most
 * in line with it. Measured, not counted, because linked tables span several
 * cells and the grid fills the gaps they leave. Null on the first or last row.
 */
export function verticalNeighbor(
  boxes: readonly TileBox[],
  key: string,
  direction: "up" | "down",
): string | null {
  const own = boxes.find((box) => box.key === key);
  if (!own) return null;
  const centerX = (box: TileBox) => box.left + box.width / 2;
  // How far a tile starts beyond this one; a pixel of rounding is no new row.
  const distance = (box: TileBox) =>
    direction === "up"
      ? own.top - (box.top + box.height)
      : box.top - (own.top + own.height);
  const beyond = boxes.filter((box) => box !== own && distance(box) > -1);
  beyond.sort(
    (a, b) =>
      Math.round(distance(a)) - Math.round(distance(b)) ||
      Math.abs(centerX(a) - centerX(own)) - Math.abs(centerX(b) - centerX(own)),
  );
  return beyond[0]?.key ?? null;
}
