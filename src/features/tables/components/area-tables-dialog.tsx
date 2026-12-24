/*
 * Chooses the tables of one area. Every table is listed with its current area,
 * so taking one from another area is a visible choice. Checking adds a table,
 * unchecking takes it out and leaves it without an area.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Table, TableArea } from "@/lib/api/types";
import { areaErrorKey } from "../area-errors";
import { areaOf } from "../floor-areas";
import { useAssignTableArea } from "../hooks/use-assign-table-area";

/** Most tables the backend moves in one request. */
const ASSIGN_LIMIT = 200;

export function AreaTablesDialog({
  area,
  areas,
  tables,
  businessId,
  onClose,
}: {
  area: TableArea;
  areas: ReadonlyMap<string, TableArea>;
  tables: readonly Table[];
  businessId: string;
  onClose: () => void;
}) {
  const t = useTranslations("TableAreas");
  const assign = useAssignTableArea({ businessId });
  /*
   * Only what the user changed: the lists can refresh while this is open, and
   * a table moved on another device must not be moved back by saving.
   */
  const [changes, setChanges] = useState<ReadonlyMap<string, boolean>>(
    new Map(),
  );
  const [error, setError] = useState<string | null>(null);

  const isIn = (table: Table) => table.areaId === area.id;
  const changed = tables.filter(
    (table) => (changes.get(table.id) ?? isIn(table)) !== isIn(table),
  );

  const submit = async () => {
    setError(null);
    const moves = [
      { areaId: area.id, rows: changed.filter((table) => !isIn(table)) },
      { areaId: null, rows: changed.filter(isIn) },
    ];
    try {
      // A repeated assignment changes nothing, so a failure halfway is retried
      // by saving again.
      for (const { areaId, rows } of moves)
        for (let start = 0; start < rows.length; start += ASSIGN_LIMIT)
          await assign.mutateAsync({
            areaId,
            tableIds: rows
              .slice(start, start + ASSIGN_LIMIT)
              .map((table) => table.id),
          });
      onClose();
    } catch (failure) {
      setError(t(areaErrorKey(failure, "assignError")));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t("close")} className="md:max-w-2xl">
        <DialogHeader className="pr-10">
          <DialogTitle className="text-xl leading-tight font-semibold break-words">
            {t("tablesTitle", { name: area.name })}
          </DialogTitle>
          <DialogDescription className="text-base">
            {t("tablesBody")}
          </DialogDescription>
        </DialogHeader>
        {error && <Banner variant="error" title={error} />}
        {tables.length === 0 ? (
          <p className="text-base">{t("noTables")}</p>
        ) : (
          <fieldset className="min-w-0">
            <legend className="sr-only">{t("tables")}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {tables.map((table) => (
                <label
                  key={table.id}
                  className="flex min-h-14 min-w-0 cursor-pointer items-center gap-3 rounded-2xl border bg-background px-3 py-2 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <input
                    type="checkbox"
                    checked={changes.get(table.id) ?? isIn(table)}
                    disabled={assign.isPending}
                    onChange={(event) =>
                      setChanges(
                        new Map(changes).set(table.id, event.target.checked),
                      )
                    }
                    className="size-5 shrink-0 accent-primary outline-none"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold break-words">
                      {table.name}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {areaOf(table, areas)?.name ?? t("noArea")}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <Button
          type="button"
          size="lg"
          className="min-h-12 w-full"
          disabled={changed.length === 0 || assign.isPending}
          onClick={() => void submit()}
        >
          {assign.isPending ? t("saving") : t("save")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
