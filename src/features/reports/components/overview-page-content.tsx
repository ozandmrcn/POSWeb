/*
 * The live part at the top of Analytics (Web PLAN 24.2): which tables are
 * occupied now and how today's sales ran, both from `GET /v1/reports/hourly`.
 * It refreshes every minute and keeps its own loading and error states, so a
 * failure never hides the reports below. The chart is lazy-loaded.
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

const LazyHourlyProgressionChart = dynamic(
  () =>
    import("./hourly-progression-chart").then(
      (module) => module.HourlyProgressionChart,
    ),
  {
    loading: () => (
      <span
        aria-hidden="true"
        className="block h-72 w-full animate-pulse rounded-3xl bg-secondary/40 motion-reduce:animate-none"
      />
    ),
  },
);

export function OverviewPageContent() {
  const t = useTranslations("OverviewPage");
  const locale = useLocale();
  const targetDate = formatBusinessDate();
  const { data, isLoading, error, refetch } = useGetHourlyReport(targetDate, {
    includeMinutes: true,
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (error && !data) {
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
    <section aria-labelledby="overview-title" className="min-w-0 space-y-4">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          {t("eyebrow")}
        </p>
        <h2
          id="overview-title"
          className="mt-1 font-heading text-xl font-semibold sm:text-2xl"
        >
          {t("title")}
        </h2>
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
