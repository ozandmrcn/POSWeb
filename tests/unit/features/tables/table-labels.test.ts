/* Area names in labels and in stored log entries (Web PLAN 18.5). */
import { describe, expect, it } from "vitest";
import { describeActivityTables } from "@/features/tables/activity-tables";
import { joinTableLabels, tableLabel } from "@/features/tables/table-labels";

const at = (areaName: string | null, name: string) => ({ areaName, name });

describe("labels", () => {
  it("puts the area in front, and nothing without one", () => {
    expect(tableLabel(at("Teras", "Masa 1"))).toBe("Teras · Masa 1");
    expect(tableLabel(at(null, "Masa 1"))).toBe("Masa 1");
  });

  it.each([
    [[at("Teras", "Masa 1"), at("Teras", "Masa 2")], "Teras · Masa 1 + Masa 2"],
    [
      [at("Teras", "Masa 1"), at("Bahçe", "Masa 2")],
      "Teras · Masa 1 + Bahçe · Masa 2",
    ],
    [[at("Teras", "Masa 1"), at(null, "Masa 2")], "Masa 2 + Teras · Masa 1"],
    [[at(null, "Masa 2"), at("Teras", "Masa 1")], "Masa 2 + Teras · Masa 1"],
    [[at(null, "Masa 1"), at(null, "Masa 2")], "Masa 1 + Masa 2"],
    [[], null],
  ])("joins linked tables %#", (tables, expected) => {
    expect(joinTableLabels(tables)).toBe(expected);
  });
});

describe("stored entries", () => {
  // The current names differ on purpose: an entry shows its own moment.
  const names = new Map([
    ["t1", "Renamed 1"],
    ["t2", "Renamed 2"],
  ]);

  it.each<[string, Parameters<typeof describeActivityTables>[0], string]>([
    [
      "a move between areas",
      {
        action: "BILL_MOVED",
        details: {
          fromTableId: "t1",
          fromTableName: "Masa 1",
          fromAreaName: "Teras",
          toTableId: "t2",
          toTableName: "Masa 1",
          toAreaName: "Bahçe",
        },
      },
      "Teras · Masa 1 → Bahçe · Masa 1",
    ],
    [
      "a transfer to a table without an area",
      {
        action: "BILL_TRANSFERRED",
        details: {
          fromTableName: "Masa 1",
          fromAreaName: "Teras",
          toTableName: "Masa 2",
          toAreaName: null,
        },
      },
      "Teras · Masa 1 → Masa 2",
    ],
    [
      "a link across areas",
      {
        action: "TABLES_LINKED",
        details: {
          tables: [
            { tableId: "t1", tableName: "Masa 1", areaName: "Teras" },
            { tableId: "t2", tableName: "Masa 2", areaName: "Bahçe" },
          ],
        },
      },
      "Teras · Masa 1 + Bahçe · Masa 2",
    ],
    [
      "a separation, as a list",
      {
        action: "TABLES_UNLINKED",
        tableIds: ["t1", "t2"],
        details: {
          keepTableId: "t1",
          tables: [
            { tableId: "t1", tableName: "Masa 1", areaName: "Teras" },
            { tableId: "t2", tableName: "Masa 2", areaName: "Teras" },
          ],
        },
      },
      "Teras · Masa 1, Masa 2",
    ],
    [
      "an old move without areas",
      {
        action: "BILL_MOVED",
        details: { fromTableName: "Masa 1", toTableName: "Masa 2" },
      },
      "Masa 1 → Masa 2",
    ],
    [
      "an old separation with ids only",
      { action: "TABLES_UNLINKED", tableIds: ["t1", "t2"], details: {} },
      "Renamed 1, Renamed 2",
    ],
  ])("describes %s", (_name, entry, expected) => {
    expect(describeActivityTables(entry, names)).toBe(expected);
  });
});
