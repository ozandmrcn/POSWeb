/*
 * Floor ordering model (Web PLAN 21): linked tables are one unit placed at
 * their first member, a draft order survives tables that come and go, an area
 * tab keeps hidden units in place, and a save names every table once. Pure
 * functions, no component or network needed.
 */
import { describe, expect, it } from "vitest";
import {
  buildFloorUnits,
  moveUnit,
  orderUnits,
  tableIdsOf,
  verticalNeighbor,
} from "@/features/tables/table-reorder-order";
import type { Table } from "@/lib/api/types";

const table = (id: string, extra: Partial<Table> = {}): Table => ({
  id,
  name: id,
  seats: null,
  isActive: true,
  areaId: null,
  sortOrder: 0,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
  ...extra,
});

const group = { id: "group-1", version: 1, tableIds: ["table-2", "table-4"] };
const tables = [
  table("table-1"),
  table("table-2", { group }),
  table("table-3"),
  table("table-4", { group }),
  table("table-5"),
];
const units = buildFloorUnits(tables);
const keys = (list: ReturnType<typeof buildFloorUnits>) =>
  list.map((unit) => unit.key);

describe("buildFloorUnits", () => {
  it("places a linked group once, at its first member", () => {
    expect(keys(units)).toEqual(["table-1", "group-1", "table-3", "table-5"]);
    expect(units[1]!.isGroup).toBe(true);
    expect(units[1]!.members.map((member) => member.id)).toEqual([
      "table-2",
      "table-4",
    ]);
  });
});

describe("orderUnits", () => {
  it("follows the draft, puts new tables last and ignores removed ones", () => {
    const ordered = orderUnits(units, ["table-3", "gone", "table-1"]);
    expect(keys(ordered)).toEqual(["table-3", "table-1", "group-1", "table-5"]);
  });

  it("keeps the API order without a draft", () => {
    expect(keys(orderUnits(units, null))).toEqual(keys(units));
  });
});

describe("moveUnit", () => {
  it("leaves hidden units where they are", () => {
    // table-3 and the group are hidden by an area tab.
    expect(
      moveUnit(units, ["table-1", "table-5"], "table-5", "table-1"),
    ).toEqual(["table-5", "group-1", "table-3", "table-1"]);
  });

  it("changes nothing for a unit that is not visible", () => {
    expect(moveUnit(units, ["table-1"], "table-3", "table-1")).toEqual(
      keys(units),
    );
  });
});

describe("tableIdsOf", () => {
  it("names every table once, group members next to each other", () => {
    expect(tableIdsOf(units)).toEqual([
      "table-1",
      "table-2",
      "table-4",
      "table-3",
      "table-5",
    ]);
  });
});

describe("verticalNeighbor", () => {
  const box = (key: string, column: number, row: number, columns = 1) => ({
    key,
    left: column * 110,
    top: row * 110,
    width: columns * 110 - 10,
    height: 100,
  });
  // Two columns: a b / group (both cells) / c d
  const boxes = [
    box("a", 0, 0),
    box("b", 1, 0),
    box("g", 0, 1, 2),
    box("c", 0, 2),
    box("d", 1, 2),
  ];

  it("takes the tile in the next row that is most in line", () => {
    expect(verticalNeighbor(boxes, "b", "down")).toBe("g");
    expect(verticalNeighbor(boxes, "g", "down")).toBe("c");
    expect(verticalNeighbor(boxes, "d", "up")).toBe("g");
  });

  it("finds nothing past the first and last rows", () => {
    expect(verticalNeighbor(boxes, "a", "up")).toBeNull();
    expect(verticalNeighbor(boxes, "d", "down")).toBeNull();
  });
});
