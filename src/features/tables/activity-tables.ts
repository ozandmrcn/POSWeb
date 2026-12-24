/*
 * Names the tables of an audit or activity entry: "Table 3 → Table 7" for a
 * move or transfer, "Table 1 + Table 20" for a link, a plain list otherwise.
 *
 * The backend stores name snapshots for moves, transfers and links, which stay
 * right after a table is renamed or deleted. Unlink entries only carry ids, so
 * those are looked up in the current table list. `details` has no schema.
 */
type Names = ReadonlyMap<string, string>;

const text = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;
const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export function describeActivityTables(
  entry: { details?: unknown; tableIds?: readonly string[] },
  names: Names = new Map(),
): string | null {
  const details = record(entry.details);
  const nameOf = (id: unknown, snapshot?: unknown) =>
    text(snapshot) ?? names.get(text(id) ?? "") ?? null;

  const from = nameOf(details.fromTableId, details.fromTableName);
  const to = nameOf(details.toTableId, details.toTableName);
  if (from && to) return `${from} → ${to}`;

  const linked = list(details.tables)
    .map(record)
    .map((table) => nameOf(table.tableId, table.tableName));
  if (linked.length > 0) return linked.filter(Boolean).join(" + ") || null;

  const ids = entry.tableIds ?? [
    details.keepTableId,
    ...list(details.freedTableIds),
    ...list(details.newBills).map((bill) => record(bill).tableId),
  ];
  return (
    ids
      .map((id) => nameOf(id))
      .filter(Boolean)
      .join(", ") || null
  );
}
