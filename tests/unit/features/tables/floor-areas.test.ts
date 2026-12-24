/* Which tabs the floor has and what each shows (Web PLAN 18.3). */
import { describe, expect, it } from "vitest";
import {
  areaNamesOf,
  areasById,
  floorTabs,
  selectedTab,
  tablesOfTab,
} from "@/features/tables/floor-areas";
import type { Table, TableArea } from "@/lib/api/types";

const area = (id: string, name: string) => ({ id, name }) as TableArea;
const table = (id: string, areaId: string | null, groupId?: string) =>
  ({
    id,
    areaId,
    group: groupId ? { id: groupId, version: 1, tableIds: [] } : null,
  }) as unknown as Table;

const terrace = area("a1", "Terrace");
const garden = area("a2", "Garden");
const ids = (tables: readonly Table[]) => tables.map(({ id }) => id);

describe("floorTabs", () => {
  it.each([
    ["no areas", [table("1", null)], [], [[null, 1]]],
    [
      "some tables without an area: All counts every table",
      [table("1", null), table("2", "a1")],
      [terrace, garden],
      [
        [null, 2],
        ["a1", 1],
        ["a2", 0],
      ],
    ],
    [
      "every table in an area: no All",
      [table("1", "a2")],
      [garden, terrace],
      [
        ["a2", 1],
        ["a1", 0],
      ],
    ],
    ["areas without any table: no All", [], [terrace], [["a1", 0]]],
    ["nothing at all", [], [], []],
    [
      "a table of an area that was just deleted",
      [table("1", "gone")],
      [terrace],
      [
        [null, 1],
        ["a1", 0],
      ],
    ],
  ])("%s", (_name, tables, areas, expected) => {
    expect(
      floorTabs(tables, areas).map(({ id, count }) => [id, count]),
    ).toEqual(expected);
  });

  it("keeps two areas with the same name apart", () => {
    const tabs = floorTabs(
      [table("1", "a1"), table("2", "a3"), table("3", "a3")],
      [terrace, area("a3", "Terrace")],
    );
    expect(tabs.map(({ count }) => count)).toEqual([1, 2]);
    expect(selectedTab(tabs, "a3")?.count).toBe(2);
  });
});

it("opens the first tab for an unknown address", () => {
  const tabs = floorTabs([table("1", "a1")], [terrace, garden]);
  expect(selectedTab(tabs, "a2")?.id).toBe("a2");
  expect(selectedTab(tabs, "gone")?.id).toBe("a1");
  // "All" was left behind when the last table got an area.
  expect(selectedTab(tabs, null)?.id).toBe("a1");
  expect(selectedTab([], null)).toBeNull();
});

it("shows a whole group in every area of its members", () => {
  const tables = [
    table("1", "a1", "g"),
    table("2", "a2", "g"),
    table("3", "a1"),
    table("4", null),
  ];
  expect(ids(tablesOfTab(tables, null))).toEqual(["1", "2", "3", "4"]);
  expect(ids(tablesOfTab(tables, "a1"))).toEqual(["1", "2", "3"]);
  expect(ids(tablesOfTab(tables, "a2"))).toEqual(["1", "2"]);
});

it("names each area of some tables once", () => {
  const areas = areasById([terrace, garden]);
  expect(
    areaNamesOf(
      [table("1", "a1"), table("2", "a1"), table("3", null), table("4", "a2")],
      areas,
    ),
  ).toEqual(["Terrace", null, "Garden"]);
});
