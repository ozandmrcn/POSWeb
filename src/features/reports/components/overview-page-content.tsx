/*
 * Overview page content (Web PLAN 16.6).
 *
 * The live operating view: current table occupancy plus a left-to-right
 * hourly sales progression chart (00-23) from `GET /v1/reports/hourly`.
 * The primary question is "what is happening right now?", so it leads with
 * the floor occupancy and today's hourly progression, never a historical
 * range. Loading, error and empty states are explicitly labelled so no
 * placeholder is ever mistaken for backend truth. The chart is lazy-loaded
 * with next/dynamic to protect the mobile bundle size.
 */
"use client";

import dynamic from "next/dynamic";
import { useTranslations, useLocale } from "next-intl";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { TableOccupancySummary } from "./table-occupancy-summary";
import { useGetHourlyReport } from "../hooks/use-get-hourly-report";
import { formatBusinessDate } from "@/lib/dates/business-date";

const chartLoadingLabel = "Loading the hourly sales chart…";

const LazyHourlyProgressionChart = dynamic(
  () =>
    import("./hourly-progression-chart").then(
      (module) => module.HourlyProgressionChart,
    ),
  {
    loading: () => (
      <section
        className="mt-4 rounded-2xl border bg-card p-4 shadow-sm"
        aria-label={chartLoadingLabel}
      >
        <span
          aria-hidden="true"
          className="block h-12 w-full rounded-full bg-secondary/40 animate-pulse"
        />
      </section>
    ),
  },
);

export function OverviewPageContent() {
  const t = useTranslations("OverviewPage");
  const locale = useLocale();
  const targetDate = formatBusinessDate();
  const { data, isLoading, error, refetch } = useGetHourlyReport(targetDate, {
    includeMinutes: true,
  });

  if (isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (error) {
    return (
      <Banner
        variant="error"
        title={t("errorTitle")}
        description={t("errorBody")}
      >
        <Button type="button" size="sm" onClick={() => void refetch()}>
          {t("retry")}
        </Button>
      </Banner>
    );
  }

  if (!data) {
    return (
      <section className="mt-4">
        <p className="text-sm text-muted-foreground">{t("noData")}</p>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          {t("eyebrow")}
        </p>
        <h1 className="mt-1 font-heading text-xl font-semibold sm:text-2xl">
          {t("title")}
        </h1>
      </header>
      <TableOccupancySummary occupancy={data.tableOccupancy} />
      <LazyHourlyProgressionChart
        buckets={data.buckets}
        currency="TRY"
        locale={locale}
        minuteBuckets={data.minuteBuckets ?? undefined}
      />
    </section>
  );
}
