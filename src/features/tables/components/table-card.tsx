/*
 * One table on the live floor map. The whole card opens the table's order
 * screen; only the "…" button does something else. The card link is a
 * stretched button under the content, because a button cannot contain another
 * button.
 */
"use client";

import { Clock, MoreHorizontal, Plus, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LiveDuration } from "@/components/live-duration";
import { formatMoney } from "@/lib/money";
import type { Bill, Table } from "@/lib/api/types";
import { cn } from "@/lib/utils";

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function TableCard({
  table,
  bill,
  durationAsOf,
  showOptions,
  onOpen,
  onOptions,
}: {
  table: Table;
  bill: Bill | undefined;
  /** When the bill's `openDurationSeconds` was received (epoch ms). */
  durationAsOf: number;
  showOptions: boolean;
  onOpen: () => void;
  onOptions: () => void;
}) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const seats = typeof table.seats === "number" ? table.seats : null;
  const opener = optionalString(bill?.openedByUserName);
  const total = bill ? formatMoney(bill.totalKurus, bill.currency, locale) : "";

  return (
    <article
      data-table-card={bill ? "occupied" : "free"}
      className={cn(
        "relative flex min-h-40 min-w-0 flex-col rounded-2xl border p-3 transition-colors",
        bill
          ? "border-status-occupied/50 bg-status-occupied/10"
          : "bg-background",
        !table.isActive && "opacity-60",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={
          bill
            ? t("cardOccupied", { name: table.name, total })
            : t("cardFree", { name: table.name })
        }
        className="absolute inset-0 rounded-2xl transition-colors active:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:hover)]:hover:bg-foreground/5"
      />

      <div className="pointer-events-none flex min-w-0 items-start gap-1">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-heading text-lg leading-tight font-semibold break-words">
            {table.name}
          </h3>
          {opener && (
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {opener}
            </p>
          )}
        </div>
        {showOptions && (
          <button
            type="button"
            aria-label={t("tableOptions", { name: table.name })}
            onClick={onOptions}
            className="pointer-events-auto relative -mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground active:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring [@media(hover:hover)]:hover:bg-foreground/10 [@media(hover:hover)]:hover:text-foreground"
          >
            <MoreHorizontal aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>

      <div className="pointer-events-none grid min-w-0 flex-1 place-items-center py-2 text-center">
        {bill ? (
          <span className="max-w-full text-lg font-bold tracking-tight break-words tabular-nums sm:text-2xl">
            {total}
          </span>
        ) : (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-sm font-semibold",
              table.isActive ? "text-status-free" : "text-muted-foreground",
            )}
          >
            {table.isActive && <Plus aria-hidden="true" className="size-4" />}
            {table.isActive ? t("free") : t("inactive")}
          </span>
        )}
      </div>

      <div className="pointer-events-none flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        {bill ? (
          <>
            <Clock aria-hidden="true" className="size-4 shrink-0" />
            {typeof bill.openDurationSeconds === "number" ? (
              <LiveDuration
                seconds={bill.openDurationSeconds}
                asOf={durationAsOf}
              />
            ) : (
              t("unknownDuration")
            )}
          </>
        ) : (
          <>
            <Users aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">
              {seats ? t("seats", { count: seats }) : t("seatsUnknown")}
            </span>
          </>
        )}
      </div>
    </article>
  );
}
