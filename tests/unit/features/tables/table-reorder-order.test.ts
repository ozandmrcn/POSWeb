/*
 * Table ordering model (Web PLAN 21.2): linked tables are one unit, an area
 * tab hides whole units without dropping them from the saved list, and a move
 * writes the visible subsequence back into the full id list. Pure functions,
 * no component or network needed.
 */
import { describe, expect, it } from "vitest";
import {
  buildReorderUnits,
  reorderVisibleUnits,
  visibleUnitsFor,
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

const tables = [
  table("table-1"),
  table("table-2", {
    group: {
      id: "group-1",
      version: 1,
      tableIds: ["table-2", "table-3"],
    },
  }),
  table("table-3"),
  table("table-4"),
];
const orderedIds = ["table-1", "table-2", "table-3", "table-4"];

describe("buildReorderUnits", () => {
  it("emits a linked group once, with its members in group order", () => {
    const units = buildReorderUnits(tables);
    expect(units.map((unit) => unit.key)).toEqual([
      "table-1",
      "group-1",
      "table-4",
    ]);
    const group = units.find((unit) => unit.kind === "group");
    expect(
      group && group.kind === "group" && group.members.map((m) => m.id),
    ).toEqual(["table-2", "table-3"]);
  });
});

describe("visibleUnitsFor", () => {
  it("hides a single and a group with a hidden member, keeping the rest", () => {
    const units = buildReorderUnits(tables);
    const shown = new Set(["table-1", "table-2", "table-3"]);
    expect(
      visibleUnitsFor(units, orderedIds, shown).map((unit) => unit.key),
    ).toEqual(["table-1", "group-1"]);
  });

  it("does not emit a group twice", () => {
    const units = buildReorderUnits(tables);
    const shown = new Set(["table-2", "table-3"]);
    expect(
      visibleUnitsFor(units, orderedIds, shown).map((unit) => unit.key),
    ).toEqual(["group-1"]);
  });
});

describe("reorderVisibleUnits", () => {
  it("moves a visible unit and keeps hidden ids in place", () => {
    const units = buildReorderUnits(tables);
    const shown = new Set(["table-1", "table-2", "table-3"]);
    const visible = visibleUnitsFor(units, orderedIds, shown);
    expect(reorderVisibleUnits(orderedIds, visible, 0, 1)).toEqual([
      "table-2",
      "table-3",
      "table-1",
      "table-4",
    ]);
  });

  it("moves a whole group as one unit", () => {
    const units = buildReorderUnits(tables);
    const visible = visibleUnitsFor(units, orderedIds, new Set(orderedIds));
    expect(reorderVisibleUnits(orderedIds, visible, 1, 2)).toEqual([
      "table-1",
      "table-4",
      "table-2",
      "table-3",
    ]);
  });

  it("is a no-op at the boundaries", () => {
    const units = buildReorderUnits(tables);
    const visible = visibleUnitsFor(units, orderedIds, new Set(orderedIds));
    expect(reorderVisibleUnits(orderedIds, visible, 0, -1)).toEqual(orderedIds);
    expect(reorderVisibleUnits(orderedIds, visible, 2, 2)).toEqual(orderedIds);
  });
});
