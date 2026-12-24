/*
 * Size of the linked-table card on the floor grid: as many cells as tables,
 * with as few spare cells as the number of columns allows.
 */
import { expect, it } from "vitest";
import { groupColumns } from "@/features/tables/components/table-group-card";

it.each([
  // tables, floor columns, card width in columns
  [2, 2, 2],
  [3, 2, 2],
  [2, 5, 2],
  [5, 5, 5],
  [4, 3, 2],
  [5, 4, 3],
  [6, 5, 3],
  [12, 5, 4],
])("%i linked tables on %i columns are %i wide", (count, columns, width) => {
  expect(groupColumns(count, columns)).toBe(width);
});
