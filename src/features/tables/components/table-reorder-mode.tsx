/*
 * Reorder mode of the floor (Web PLAN 21.2). It replaces the floor cards with
 * tiles that only move: nothing here opens a table or its menu, and sales
 * without a table are not part of the order. A tile is dragged by its handle
 * or moved with the arrow buttons; "Save" sends every table id at once.
 *
 * The draft is a list of unit keys, not a copy of the tables, so a table that
 * another device adds or removes shows up here without going stale. Mounting
 * the component starts a fresh draft and unmounting it drops the draft.
 */
"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, GripVertical } from "lucide-react";
import { Banner } from "@/components/banner";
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
  type FloorUnit,
} from "../table-reorder-order";
import {
  floorGridClassName,
  groupCellClassName,
  groupSpans,
} from "./table-group-card";

/** Distance from the screen edge where a drag starts to scroll the floor. */
const SCROLL_EDGE_TOP = 80;
/** The bottom edge is deeper: the dock and the Save bar cover it. */
const SCROLL_EDGE_BOTTOM = 160;
const SCROLL_STEP = 10;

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
  const [draggedKey, setDraggedKey] = useState<string | null>(null);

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
  // The window listeners of a drag outlive renders; they call the newest move.
  const moveRef = useRef(move);
  useEffect(() => {
    moveRef.current = move;
  });

  /*
   * A drag listens on the window, not on its handle: reordering moves the
   * handle in the DOM, which drops pointer capture and would lose the release.
   */
  useEffect(() => {
    if (draggedKey === null) return;
    let pointerY: number | null = null;
    let lastTarget: string | null = null;
    let frame = 0;
    const onMove = (event: globalThis.PointerEvent) => {
      pointerY = event.clientY;
      const key =
        document
          .elementFromPoint(event.clientX, event.clientY)
          ?.closest<HTMLElement>("[data-order-unit]")?.dataset.orderUnit ??
        null;
      // Move once per tile entered; tiles of different sizes would otherwise
      // swap back and forth under a still pointer.
      if (key === lastTarget) return;
      lastTarget = key;
      if (key && key !== draggedKey) moveRef.current(draggedKey, key);
    };
    const onEnd = () => setDraggedKey(null);
    // The handle blocks touch scrolling, so a long floor scrolls from here.
    const scroll = () => {
      if (pointerY !== null) {
        if (pointerY < SCROLL_EDGE_TOP) window.scrollBy(0, -SCROLL_STEP);
        else if (pointerY > window.innerHeight - SCROLL_EDGE_BOTTOM)
          window.scrollBy(0, SCROLL_STEP);
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [draggedKey]);

  const startDrag = (unit: FloorUnit, event: PointerEvent) => {
    if (event.button !== 0 || reorder.isPending) return;
    event.preventDefault();
    setDraggedKey(unit.key);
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
      <h3 className="text-base font-semibold">{t("orderModeTitle")}</h3>
      <p className="mb-3 text-sm text-muted-foreground sm:text-base">
        {t("orderModeBody")}
      </p>

      <ul className={floorGridClassName}>
        {visible.map((unit, index) => {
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
                "flex min-w-0 flex-col justify-between gap-2 rounded-2xl border p-2",
                unit.isGroup && groupCellClassName,
                occupied
                  ? "border-status-occupied/50 bg-status-occupied/10"
                  : "bg-background",
                draggedKey === unit.key && "ring-2 ring-primary",
              )}
            >
              <div className="flex min-w-0 items-start gap-1">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-3 font-heading text-base leading-tight font-semibold break-words">
                    {name}
                  </p>
                  {occupied && (
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {t("occupied")}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={t("dragTable", { name })}
                  title={t("dragTable", { name })}
                  onPointerDown={(event) => startDrag(unit, event)}
                  className="grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
                >
                  <GripVertical aria-hidden="true" className="size-5" />
                </button>
              </div>
              <div className="flex justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  aria-label={t("moveEarlier", { name })}
                  disabled={index === 0 || reorder.isPending}
                  className="min-h-11 min-w-11"
                  onClick={() => move(unit.key, visible[index - 1]!.key)}
                >
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  aria-label={t("moveLater", { name })}
                  disabled={index === visible.length - 1 || reorder.isPending}
                  className="min-h-11 min-w-11"
                  onClick={() => move(unit.key, visible[index + 1]!.key)}
                >
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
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
