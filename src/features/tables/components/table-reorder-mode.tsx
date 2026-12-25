/*
 * Reorder mode of the floor (Web PLAN 21.2). It replaces the floor cards with
 * tiles that only move: nothing here opens a table or its menu, and sales
 * without a table are not part of the order. A tile is dragged, or moved with
 * the arrow keys (up and down go a row); "Save" sends every table id at once.
 *
 * The draft is a list of unit keys, not a copy of the tables, so a table that
 * another device adds or removes shows up here without going stale. Mounting
 * the component starts a fresh draft and unmounting it drops the draft.
 */
"use client";

import { useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { GripHorizontal, Move } from "lucide-react";
import { Banner } from "@/components/banner";
import {
  draggedItemClassName,
  reorderItemClassName,
  useDragReorder,
} from "@/components/use-drag-reorder";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import type { Table } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { useReorderTables } from "../hooks/use-reorder-tables";
import {
  buildFloorUnits,
  moveUnit,
  orderUnits,
  tableIdsOf,
  verticalNeighbor,
} from "../table-reorder-order";
import {
  floorGridClassName,
  groupCellClassName,
  groupSpans,
} from "./table-group-card";

export function TableReorderMode({
  tables,
  shownTables,
  occupiedTableIds,
  businessId,
  onClose,
}: {
  /** Every table, in the API order. */
  tables: readonly Table[];
  /** The tables of the open area tab. */
  shownTables: readonly Table[];
  occupiedTableIds: ReadonlySet<string>;
  businessId: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("TablesPage");
  const reorder = useReorderTables({ businessId });
  const [draft, setDraft] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const units = orderUnits(buildFloorUnits(tables), draft);
  const shownIds = new Set(shownTables.map((table) => table.id));
  const visible = units.filter((unit) =>
    unit.members.some((table) => shownIds.has(table.id)),
  );

  const move = (fromKey: string, toKey: string) =>
    setDraft(
      moveUnit(
        units,
        visible.map((unit) => unit.key),
        fromKey,
        toKey,
      ),
    );
  const { draggedKey, handleProps } = useDragReorder({ onMove: move });

  /* Arrow keys: left and right are one place, up and down one row. */
  const stepByKey = (event: KeyboardEvent<HTMLElement>, key: string) => {
    const index = visible.findIndex((unit) => unit.key === key);
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const boxes = Array.from(
        event.currentTarget
          .closest("ul")
          ?.querySelectorAll<HTMLElement>("[data-order-unit]") ?? [],
        (tile) => {
          const { left, top, width, height } = tile.getBoundingClientRect();
          return { key: tile.dataset.orderUnit!, left, top, width, height };
        },
      );
      const target = verticalNeighbor(
        boxes,
        key,
        event.key === "ArrowUp" ? "up" : "down",
      );
      if (target) move(key, target);
      return;
    }
    const target =
      visible[index + (event.key === "ArrowLeft" ? -1 : 1)]?.key ?? null;
    if (target) move(key, target);
  };

  const save = async () => {
    setError(null);
    try {
      await reorder.mutateAsync({ tableIds: tableIdsOf(units) });
      onClose();
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "CONFLICT") {
        // The hook has refetched: drop the draft and start from the new list.
        setDraft(null);
        setError(t("orderConflict"));
        return;
      }
      setError(
        t(
          failure instanceof ApiError && failure.status === 403
            ? "writeDenied"
            : "orderSaveError",
        ),
      );
    }
  };

  return (
    <div data-table-reorder>
      {/* The mode changes what a tap does, so it says so in plain sight. */}
      <div
        role="status"
        className="mb-3 flex items-start gap-3 rounded-2xl border-2 border-primary bg-primary/10 p-3"
      >
        <Move
          aria-hidden="true"
          className="mt-0.5 size-6 shrink-0 text-primary"
        />
        <div className="min-w-0">
          <p className="text-base font-semibold">{t("orderModeTitle")}</p>
          <p className="text-sm text-muted-foreground sm:text-base">
            {t("orderModeBody")}
          </p>
        </div>
      </div>

      <ul className={floorGridClassName}>
        {visible.map((unit) => {
          const name = unit.members.map((table) => table.name).join(" + ");
          const occupied = unit.members.some((table) =>
            occupiedTableIds.has(table.id),
          );
          return (
            <li
              key={unit.key}
              data-order-unit={unit.key}
              style={unit.isGroup ? groupSpans(unit.members.length) : undefined}
              className={cn(
                "grid min-w-0",
                reorderItemClassName,
                unit.isGroup && groupCellClassName,
                occupied
                  ? "border-status-occupied/60 bg-status-occupied/10"
                  : "border-primary/40 bg-background",
                draggedKey === unit.key && draggedItemClassName,
              )}
            >
              <button
                type="button"
                aria-label={t("dragTable", { name })}
                title={t("dragTable", { name })}
                aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
                disabled={reorder.isPending}
                onPointerDown={handleProps(unit.key, () => {}).onPointerDown}
                onKeyDown={(event) => {
                  if (!event.key.startsWith("Arrow")) return;
                  event.preventDefault();
                  stepByKey(event, unit.key);
                }}
                className="flex min-h-28 min-w-0 cursor-grab touch-none flex-col items-center justify-center rounded-xl p-1.5 text-center focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
              >
                <GripHorizontal
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                <span
                  data-tile-name
                  className="line-clamp-3 max-w-full font-heading text-base leading-tight font-semibold break-words"
                >
                  {name}
                </span>
                {occupied && (
                  <span className="text-sm text-muted-foreground">
                    {t("occupied")}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {/* Sticks above the dock, within reach of the thumb on a long floor. */}
      <div className="sticky bottom-0 z-10 mt-3 flex flex-col gap-2 border-t bg-card py-3">
        {error && <Banner variant="error" title={error} />}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-auto min-h-12 whitespace-normal"
            disabled={reorder.isPending}
            onClick={onClose}
          >
            {t("cancelOrder")}
          </Button>
          <Button
            type="button"
            size="lg"
            className="h-auto min-h-12 whitespace-normal"
            disabled={reorder.isPending}
            onClick={() => void save()}
          >
            {reorder.isPending ? t("saving") : t("saveOrder")}
          </Button>
        </div>
      </div>
    </div>
  );
}
