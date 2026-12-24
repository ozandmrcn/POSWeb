/*
 * "Merge tables": this table and the chosen ones share one bill until they are
 * separated or the bill is closed. A table that is already linked brings its
 * whole group, so a group is offered as one choice.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { billsByTable } from "@/features/bills/bill-display";
import type { Bill, Table } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { useTableLabels } from "../hooks/use-table-labels";
import { useLinkTables } from "../hooks/use-link-tables";
import { tableActionErrorKey } from "../table-actions";

export function LinkTablesForm({
  table,
  tables,
  openBills,
  businessId,
  onDone,
}: {
  /** The table the action started on; the shared bill is stored on it. */
  table: Table;
  tables: readonly Table[];
  openBills: readonly Bill[];
  businessId: string | null;
  onDone: () => void;
}) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const link = useLinkTables({ businessId });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const { labels, joinLabels } = useTableLabels(tables, businessId);
  const ownName = labels.get(table.id) ?? table.name;
  const billByTable = billsByTable(openBills);
  const amount = (bill: Bill) =>
    formatMoney(bill.totalKurus, bill.currency, locale);

  /** One choice per free-standing table or per group, by its first table. */
  const choices = tables
    .filter(
      (item) =>
        item.id !== table.id &&
        item.isActive &&
        (!item.group || item.group.tableIds[0] === item.id),
    )
    .map((item) => {
      const tableIds = item.group?.tableIds ?? [item.id];
      return {
        id: item.id,
        tableIds,
        name: joinLabels(tableIds) ?? item.name,
        bill: billByTable.get(item.id),
      };
    });
  // Derived on every render: a chosen table may be linked on another device.
  const chosen = choices.filter((choice) => selected.has(choice.id));
  const ownBill = billByTable.get(table.id);
  const combined = [
    ...(ownBill ? [{ name: ownName, bill: ownBill }] : []),
    ...chosen.flatMap(({ name, bill }) => (bill ? [{ name, bill }] : [])),
  ];

  const submit = async () => {
    setError(null);
    try {
      await link.mutateAsync({
        tableId: table.id,
        tableIds: chosen.flatMap((choice) => choice.tableIds),
        billVersions: combined.map(({ bill }) => ({
          billId: bill.id,
          version: bill.version,
        })),
      });
      onDone();
    } catch (failure) {
      const key = tableActionErrorKey(failure, "mergeTablesError");
      setError(t(key === "writeDenied" ? "linkDenied" : key));
    }
  };

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{t("mergeTablesBody")}</p>
      {error && <Banner variant="error" title={error} />}
      {choices.length === 0 ? (
        <p className="text-base">{t("noTablesToMerge")}</p>
      ) : (
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">{t("mergeWith")}</legend>
          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {choices.map((choice) => (
              <label
                key={choice.id}
                className="flex min-h-14 min-w-0 cursor-pointer items-center gap-3 rounded-2xl border bg-background px-3 py-2 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <input
                  type="checkbox"
                  checked={selected.has(choice.id)}
                  disabled={link.isPending}
                  onChange={(event) => {
                    const next = new Set(selected);
                    if (event.target.checked) next.add(choice.id);
                    else next.delete(choice.id);
                    setSelected(next);
                  }}
                  className="size-5 shrink-0 accent-primary outline-none"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold break-words">
                    {choice.name}
                  </span>
                  <span className="block text-sm text-muted-foreground tabular-nums">
                    {choice.bill ? amount(choice.bill) : t("free")}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {chosen.length > 0 && (
        <div
          role="status"
          data-merge-summary="true"
          className="rounded-2xl border bg-muted/40 p-3 text-base"
        >
          <p className="font-semibold break-words">
            {t("mergeSummary", {
              tables: [ownName, ...chosen.map(({ name }) => name)].join(" + "),
            })}
          </p>
          <p className="mt-1 text-sm break-words text-muted-foreground">
            {combined.length === 0
              ? t("mergeNoBills")
              : t("mergeBills", {
                  bills: combined
                    .map(({ name, bill }) => `${name} (${amount(bill)})`)
                    .join(", "),
                })}
          </p>
        </div>
      )}
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={chosen.length === 0 || link.isPending}
        onClick={() => void submit()}
      >
        {link.isPending ? t("merging") : t("mergeTables")}
      </Button>
    </div>
  );
}
