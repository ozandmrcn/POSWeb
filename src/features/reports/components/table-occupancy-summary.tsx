/*
 * Table occupancy summary for the Overview screen (Web PLAN 16.6,
 * backend Phase 25).
 *
 * Renders the server-provided table occupancy (total / occupied / free)
 * as a radial donut chart plus a compact stat line. The values come
 * straight from `GET /v1/reports/hourly`; nothing is derived or guessed
 * on the client. Colors use semantic tokens so the chart works in both
 * dark and light themes.
 */
"use client";

import { useTranslations } from "next-intl";
import type { TableOccupancy } from "@/lib/api/types";

interface TableOccupancySummaryProps {
  occupancy: TableOccupancy;
}

const SIZE = 160;
const R = 62;
const CX = SIZE / 2;
const CY = SIZE / 2;
const STROKE = 14;
const CIRCUMFERENCE = 2 * Math.PI * R;

function strokeDasharray(percent: number): string {
  const d = (CIRCUMFERENCE * percent) / 100;
  return `${d} ${CIRCUMFERENCE}`;
}

export function TableOccupancySummary({
  occupancy,
}: TableOccupancySummaryProps) {
  const t = useTranslations("OverviewPage");
  const total = occupancy.totalTables ?? 0;
  const occupied = occupancy.occupiedTables ?? 0;
  const free = occupancy.freeTables ?? 0;
  const occupiedPct = total > 0 ? Math.round((occupied / total) * 100) : 0;

  return (
    <section aria-labelledby="overview-occupancy-heading" className="mt-4">
      <h2 id="overview-occupancy-heading" className="sr-only">
        {t("tableOccupancy")}
      </h2>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="relative flex items-center justify-center">
          <svg
            width={SIZE}
            height={SIZE}
            role="img"
            aria-label={t("occupancyChartLabel", { occupied, total })}
          >
            <circle
              cx={CX}
              cy={CY}
              r={R}
              fill="none"
              stroke="currentColor"
              strokeWidth={STROKE}
              className="text-muted"
            />
            <circle
              cx={CX}
              cy={CY}
              r={R}
              fill="none"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinecap="round"
              // Only the arc starts at twelve o'clock; the text stays upright.
              transform={`rotate(-90 ${CX} ${CY})`}
              // A zero-length round cap would still draw a dot.
              opacity={occupied > 0 ? 1 : 0}
              className="text-primary"
              strokeDasharray={strokeDasharray(occupiedPct)}
              data-occupied={occupied}
              data-total={total}
            />
            <text
              x={CX}
              y={CY + 5}
              textAnchor="middle"
              className="fill-foreground text-2xl font-bold"
            >
              {occupied}
            </text>
            <text
              x={CX}
              y={CY + 24}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px] tracking-wider uppercase"
            >
              {t("occupiedTables")}
            </text>
          </svg>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4 sm:gap-x-6 sm:gap-y-2 min-w-0">
          <div className="rounded-xl border bg-card p-3 text-center shadow-sm">
            <span className="block text-sm font-bold text-foreground">
              {total}
            </span>
            <span className="mt-1 text-xs text-muted-foreground">
              {t("totalTables")}
            </span>
          </div>
          <div className="rounded-xl border bg-card p-3 text-center shadow-sm">
            <span className="block text-sm font-bold text-foreground">
              {free}
            </span>
            <span className="mt-1 text-xs text-muted-foreground">
              {t("freeTables")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
