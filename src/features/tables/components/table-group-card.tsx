/*
 * Linked tables on the floor map: one frame with every member side by side
 * and a single total, because they share one bill. Any member opens the same
 * order. The link icon and the joined name mark the group without color.
 *
 * The frame is a cell of the floor grid and covers as many cells as it has
 * members: side by side while the row is wide enough, otherwise as a block.
 */
"use client";

import type { CSSProperties } from "react";
import { Clock, MoreHorizontal, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LiveDuration } from "@/components/live-duration";
import { StatusBadge } from "@/components/ui/status-badge";
import { billOpenerName, isBillPaid } from "@/features/bills/bill-display";
import type { Bill, Table } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { LinkedTableNames } from "./linked-table-names";

/** Columns of the floor grid per breakpoint; the class name below matches. */
const FLOOR_COLUMNS = { base: 2, sm: 3, lg: 4, xl: 5 } as const;
export const floorGridClassName =
  "grid min-w-0 auto-rows-[minmax(10rem,auto)] grid-flow-row-dense grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5";

/**
 * Width of the block for `count` tables on a floor with `columns` columns: the
 * one that wastes the fewest cells (4 tables on 3 columns are 2 x 2), and of
 * those the widest.
 */
export function groupColumns(count: number, columns: number): number {
  if (count <= columns) return count;
  let best = columns;
  for (let width = columns - 1; width >= 2; width -= 1)
    if (Math.ceil(count / width) * width < Math.ceil(count / best) * best)
      best = width;
  return best;
}

/** The floor grid cells a group covers; needs `groupSpans` as its style. */
export const groupCellClassName =
  "col-span-(--cols-base) row-span-(--rows-base) sm:col-span-(--cols-sm) sm:row-span-(--rows-sm) lg:col-span-(--cols-lg) lg:row-span-(--rows-lg) xl:col-span-(--cols-xl) xl:row-span-(--rows-xl)";

/** Column and row span of a group at every breakpoint, as CSS variables. */
export function groupSpans(count: number): CSSProperties {
  return Object.fromEntries(
    Object.entries(FLOOR_COLUMNS).flatMap(([breakpoint, columns]) => {
      const width = groupColumns(count, columns);
      return [
        [`--cols-${breakpoint}`, width],
        [`--rows-${breakpoint}`, Math.ceil(count / width)],
      ];
    }),
  );
}

export function TableGroupCard({
  tables,
  area,
  bill,
  durationAsOf,
  showOptions,
  onOpen,
  onOptions,
}: {
  /** The members, in the order of the group. */
  tables: readonly Table[];
  /** Areas of the members; left out where the tab already says it. */
  area?: string | null;
  bill: Bill | undefined;
  /** When the bill's `openDurationSeconds` was received (epoch ms). */
  durationAsOf: number;
  showOptions: boolean;
  onOpen: (tableId: string) => void;
  onOptions: () => void;
}) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const name = tables.map((table) => table.name).join(" + ");
  const opener = billOpenerName(bill);
  const total = bill ? formatMoney(bill.totalKurus, bill.currency, locale) : "";
  const paid = isBillPaid(bill);

  return (
    <article
      data-table-group={bill ? "occupied" : "free"}
      style={groupSpans(tables.length)}
      className={cn(
        groupCellClassName,
        "flex min-w-0 flex-col gap-1.5 rounded-2xl border p-3",
        bill
          ? "border-status-occupied/50 bg-status-occupied/10"
          : "border-primary/40 bg-background",
      )}
    >
      <div className="-mt-2 flex min-w-0 items-start gap-1">
        <h3 className="min-w-0 flex-1 font-heading text-lg leading-tight font-semibold">
          <LinkedTableNames name={name} />
        </h3>
        {showOptions && (
          <button
            type="button"
            aria-label={t("tableOptions", { name })}
            onClick={onOptions}
            className="-mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground active:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring [@media(hover:hover)]:hover:bg-foreground/10 [@media(hover:hover)]:hover:text-foreground"
          >
            <MoreHorizontal aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>

      {area && (
        <p
          data-table-area
          className="-mt-1 truncate text-sm font-medium text-muted-foreground"
        >
          {area}
        </p>
      )}

      <div className="flex min-w-0 items-center justify-between gap-3">
        {bill ? (
          <>
            <span className="flex shrink-0 items-center gap-2">
              <span className="text-lg font-bold tracking-tight tabular-nums sm:text-2xl">
                {total}
              </span>
              {paid && <StatusBadge status="paid" />}
            </span>
            <span
              className={cn(
                "flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground",
                // A phone has no room for both; the label matters more.
                paid && "max-sm:hidden",
              )}
            >
              {opener && <span className="truncate">{opener}</span>}
              <Clock aria-hidden="true" className="size-4 shrink-0" />
              {typeof bill.openDurationSeconds === "number" ? (
                <LiveDuration
                  seconds={bill.openDurationSeconds}
                  asOf={durationAsOf}
                />
              ) : (
                t("unknownDuration")
              )}
            </span>
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-status-free">
            <Plus aria-hidden="true" className="size-4" />
            {t("free")}
          </span>
        )}
      </div>

      <div className="grid min-w-0 flex-1 auto-rows-fr grid-cols-[repeat(var(--cols-base),minmax(0,1fr))] gap-2 sm:grid-cols-[repeat(var(--cols-sm),minmax(0,1fr))] lg:grid-cols-[repeat(var(--cols-lg),minmax(0,1fr))] xl:grid-cols-[repeat(var(--cols-xl),minmax(0,1fr))]">
        {tables.map((table) => (
          <button
            key={table.id}
            type="button"
            aria-label={
              bill
                ? t(paid ? "cardMemberPaid" : "cardMemberOccupied", {
                    name: table.name,
                    total,
                  })
                : t("cardMemberFree", { name: table.name })
            }
            onClick={() => onOpen(table.id)}
            className="min-h-12 min-w-0 rounded-xl border bg-card px-3 py-2 text-base font-semibold break-words transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:hover)]:hover:bg-muted"
          >
            {table.name}
          </button>
        ))}
      </div>
    </article>
  );
}
