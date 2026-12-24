/*
 * Table occupancy summary for the Overview screen (Web PLAN 16.6).
 *
 * Renders the server-provided table occupancy (total / occupied / free)
 * as three stat cells. The values come straight from `GET /v1/reports/hourly`;
 * nothing is derived or guessed on the client.
 */
"use client";

import { useTranslations } from "next-intl";
import type { TableOccupancy } from "@/lib/api/types";

interface TableOccupancySummaryProps {
  occupancy: TableOccupancy;
}

export function TableOccupancySummary({
  occupancy,
}: TableOccupancySummaryProps) {
  const t = useTranslations("OverviewPage");

  const stats = [
    { value: occupancy.totalTables, label: t("totalTables") },
    { value: occupancy.occupiedTables, label: t("occupiedTables") },
    { value: occupancy.freeTables, label: t("freeTables") },
  ];

  return (
    <section aria-labelledby="overview-occupancy-heading" className="mt-4">
      <h2 id="overview-occupancy-heading" className="sr-only">
        {t("tableOccupancy")}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border bg-card p-4 text-center shadow-sm"
          >
            <span className="block text-2xl font-bold text-foreground">
              {stat.value}
            </span>
            <span className="mt-1 text-sm text-muted-foreground">
              {stat.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
