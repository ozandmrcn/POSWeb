/*
 * Names the tables of an audit or activity entry: "Table 3 → Table 7" for a
 * move or transfer, "Table 1 + Table 20" for a link, a plain list otherwise.
 *
 * The backend stores the names of that moment, tables and areas, which stay
 * right after either is renamed, moved or deleted. Old entries have no area and
 * old unlink entries only ids: an id is looked up in the current table list,
 * but an area never is, because the table may have been elsewhere then.
 * `details` has no schema.
 */
import { joinTableLabels, tableLabel, type NamedTable } from "./table-labels";

type Names = ReadonlyMap<string, string>;

const text = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;
const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export function describeActivityTables(
  entry: {
    action?: string;
    details?: unknown;
    tableIds?: readonly string[];
  },
  names: Names = new Map(),
): string | null {
  const details = record(entry.details);
  const tableOf = (
    id: unknown,
    snapshot?: unknown,
    areaName?: unknown,
  ): NamedTable[] => {
    const name = text(snapshot) ?? names.get(text(id) ?? "");
    return name ? [{ name, areaName: text(areaName) }] : [];
  };

  const [from] = tableOf(
    details.fromTableId,
    details.fromTableName,
    details.fromAreaName,
  );
  const [to] = tableOf(
    details.toTableId,
    details.toTableName,
    details.toAreaName,
  );
  if (from && to) return `${tableLabel(from)} → ${tableLabel(to)}`;

  const members = list(details.tables).map(record);
  if (members.length > 0)
    return joinTableLabels(
      members.flatMap((table) =>
        tableOf(table.tableId, table.tableName, table.areaName),
      ),
      // Separated tables are a list; "+" would read as merged.
      entry.action === "TABLES_UNLINKED" ? ", " : " + ",
    );

  const ids = entry.tableIds ?? [
    details.keepTableId,
    ...list(details.freedTableIds),
    ...list(details.newBills).map((bill) => record(bill).tableId),
  ];
  return joinTableLabels(
    ids.flatMap((id) => tableOf(id)),
    ", ",
  );
}
