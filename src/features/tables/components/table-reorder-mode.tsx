/*
 * Reorder mode of the floor (Web PLAN 21.2). It replaces the floor cards with
 * tiles that only move: nothing here opens a table or its menu, and sales
 * without a table are not part of the order. A tile is dragged by its name or
 * moved one place with the four arrows around it (up and down go a row);
 * "Save" sends every table id at once.
 *
 * The draft is a list of unit keys, not a copy of the tables, so a table that
 * another device adds or removes shows up here without going stale. Mounting
 * the component starts a fresh draft and unmounting it drops the draft.
 */
"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowRight,
  GripHorizontal,
  Move,
} from "lucide-react";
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
  verticalNeighbor,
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

  const moveRow = (
    event: MouseEvent<HTMLElement>,
    key: string,
    direction: "up" | "down",
  ) => {
    const boxes = Array.from(
      event.currentTarget
        .closest("ul")
        ?.querySelectorAll<HTMLElement>("[data-order-unit]") ?? [],
      (tile) => {
        const { left, top, width, height } = tile.getBoundingClientRect();
        return { key: tile.dataset.orderUnit!, left, top, width, height };
      },
    );
    const target = verticalNeighbor(boxes, key, direction);
    if (target) move(key, target);
  };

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
        {visible.map((unit, index) => {
          const name = unit.members.map((table) => table.name).join(" + ");
          const occupied = unit.members.some((table) =>
            occupiedTableIds.has(table.id),
          );
          const first = index === 0;
          const last = index === visible.length - 1;
          const arrow = (
            labelKey: "moveUp" | "moveDown" | "moveLeft" | "moveRight",
            Icon: typeof ArrowUp,
            disabled: boolean,
            onClick: (event: MouseEvent<HTMLElement>) => void,
            place: string,
          ) => (
            <Button
              type="button"
              variant="outline"
              aria-label={t(labelKey, { name })}
              disabled={disabled || reorder.isPending}
              className={cn("size-11 bg-card", place)}
              onClick={onClick}
            >
              <Icon aria-hidden="true" />
            </Button>
          );
          return (
            <li
              key={unit.key}
              data-order-unit={unit.key}
              style={unit.isGroup ? groupSpans(unit.members.length) : undefined}
              className={cn(
                // A narrow card has no room for three targets in a row: the
                // arrows sit in its corners there, and on its edges from `sm`.
                "grid min-w-0 grid-cols-2 grid-rows-[auto_1fr_auto] gap-2 rounded-2xl border-2 border-dashed p-1.5 [grid-template-areas:'up_down'_'name_name'_'left_right']",
                "sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-1 sm:[grid-template-areas:'._up_.'_'left_name_right'_'._down_.']",
                unit.isGroup && groupCellClassName,
                occupied
                  ? "border-status-occupied/60 bg-status-occupied/10"
                  : "border-primary/40 bg-background",
                draggedKey === unit.key && "border-solid ring-2 ring-primary",
              )}
            >
              {arrow(
                "moveUp",
                ArrowUp,
                first,
                (event) => moveRow(event, unit.key, "up"),
                "[grid-area:up] justify-self-start sm:justify-self-center",
              )}
              {arrow(
                "moveDown",
                ArrowDown,
                last,
                (event) => moveRow(event, unit.key, "down"),
                "[grid-area:down] justify-self-end sm:justify-self-center",
              )}
              {arrow(
                "moveLeft",
                ArrowLeft,
                first,
                () => move(unit.key, visible[index - 1]!.key),
                "[grid-area:left] justify-self-start self-center",
              )}
              {arrow(
                "moveRight",
                ArrowRight,
                last,
                () => move(unit.key, visible[index + 1]!.key),
                "[grid-area:right] justify-self-end self-center",
              )}
              <button
                type="button"
                aria-label={t("dragTable", { name })}
                title={t("dragTable", { name })}
                onPointerDown={(event) => startDrag(unit, event)}
                className="flex min-h-11 min-w-0 cursor-grab touch-none flex-col items-center justify-center rounded-xl text-center [grid-area:name] focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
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
