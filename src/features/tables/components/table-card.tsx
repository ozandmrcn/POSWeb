/*
 * One table, or one sale without a table, on the live floor map. The whole card
 * opens the order screen; only the "…" button does something else. The card link is a
 * stretched button under the content, because a button cannot contain another
 * button.
 */
"use client";

import { Clock, MoreHorizontal, Plus, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LiveDuration } from "@/components/live-duration";
import { formatMoney } from "@/lib/money";
import { StatusBadge } from "@/components/ui/status-badge";
import { billOpenerName, isBillPaid } from "@/features/bills/bill-display";
import type { Bill, Table } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function TableCard({
  table,
  area,
  bill,
  durationAsOf,
  showOptions,
  onOpen,
  onOptions,
}: {
  table: Pick<Table, "name" | "isActive"> & { seats?: unknown };
  /** Area line under the name; left out where the tab already says it. */
  area?: string | null;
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
  const opener = billOpenerName(bill);
  const total = bill ? formatMoney(bill.totalKurus, bill.currency, locale) : "";
  const paid = isBillPaid(bill);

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
            ? t(paid ? "cardPaid" : "cardOccupied", { name: table.name, total })
            : t("cardFree", { name: table.name })
        }
        className="absolute inset-0 rounded-2xl transition-colors active:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:hover)]:hover:bg-foreground/5"
      />

      <div className="pointer-events-none flex min-w-0 items-start gap-1">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-heading text-lg leading-tight font-semibold break-words">
            {table.name}
          </h3>
          {area && (
            <p
              data-table-area
              className="mt-0.5 truncate text-sm font-medium text-muted-foreground"
            >
              {area}
            </p>
          )}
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

      <div
        className={cn(
          "pointer-events-none grid min-w-0 flex-1 place-items-center text-center",
          // The label uses the padding, so a paid card is as high as the others.
          !paid && "py-2",
        )}
      >
        {bill ? (
          <span className="flex max-w-full flex-col items-center gap-1">
            <span className="max-w-full text-lg font-bold tracking-tight break-words tabular-nums sm:text-2xl">
              {total}
            </span>
            {paid && <StatusBadge status="paid" />}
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

      {/* Stays as an empty line without seats, so every "Free" lines up. */}
      <div className="pointer-events-none flex min-h-5 min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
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
          seats && (
            <>
              <Users aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{t("seats", { count: seats })}</span>
            </>
          )
        )}
      </div>
    </article>
  );
}
