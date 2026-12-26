/*
 * Reports workspace (Web PLAN 8.1). Reads daily and range report data from
 * the backend and presents revenue, bill counts, VAT/discount totals,
 * payment-method and bill-type breakdowns, and product sales.
 *
 * All reads are session-authenticated through the typed hooks in this
 * feature directory; no write operations exist on this screen, so read-only
 * access is allowed. Money stays integer kurus on the wire and is formatted
 * at display time in the API currency.
 *
 * Layout: phone shows summary cards and ranked lists; tablet/desktop adds
 * a side area for chart/data breakdowns. Every field displayed comes from
 * the backend response exactly.
 */
"use client";

import { useTranslations, useLocale } from "next-intl";
import { useState, type ReactNode } from "react";
import { Banner } from "@/components/banner";
import { DateInput } from "@/components/date-input";
import { Money } from "@/components/money";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useGetDailyReport } from "../hooks/use-get-daily-report";
import { useGetRangeReport } from "../hooks/use-get-range-report";
import type { DailyReportRange } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import {
  formatBusinessDate,
  inclusiveDateDistance,
} from "@/lib/dates/business-date";
import { formatCalendarDate } from "@/lib/dates/turkish-date";

type ReportView = "daily" | "range";
type CsvValue = string | number;
type ChartItem = { label: string; value: number };

function escapeCsv(value: CsvValue): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function downloadCsv(fileName: string, rows: CsvValue[][]): void {
  const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function billTypeIcon(billType: string): string {
  switch (billType) {
    case "DINE_IN":
      return "🍽️";
    case "TAKEAWAY":
      return "🥡";
    case "COUNTER":
      return "🏪";
    default:
      return "📋";
  }
}

function ReportBarChart({
  title,
  items,
  formatValue,
}: {
  title: string;
  items: ChartItem[];
  formatValue: (value: number) => string;
}) {
  const maximum = Math.max(...items.map((item) => item.value), 0);

  return (
    <section
      className="mt-6 hidden rounded-2xl border bg-secondary/40 p-4 md:block"
      aria-label={title}
      data-report-chart="true"
    >
      <h4 className="text-sm font-semibold">{title}</h4>
      <div className="mt-4 grid gap-3">
        {items.map((item) => {
          const width = maximum > 0 ? (item.value / maximum) * 100 : 0;
          return (
            <div key={item.label} className="grid gap-1.5">
              <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{item.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatValue(item.value)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-background">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ReportsPageContent({
  overview,
}: {
  /** The live overview, shown above the report workspace. */
  overview?: ReactNode;
} = {}) {
  const t = useTranslations("ReportsPage");
  const locale = useLocale();
  const [view, setView] = useState<ReportView>("daily");

  const [dailyDate, setDailyDate] = useState(() => formatBusinessDate());
  const [rangeFrom, setRangeFrom] = useState<string | null>(null);
  const [rangeTo, setRangeTo] = useState<string | null>(null);

  const rangeDayCount =
    rangeFrom && rangeTo ? inclusiveDateDistance(rangeFrom, rangeTo) : null;
  const rangeIsComplete = Boolean(rangeFrom && rangeTo);
  const rangeError = !rangeIsComplete
    ? rangeFrom || rangeTo
      ? "rangeIncomplete"
      : null
    : rangeDayCount === null
      ? "rangeInvalidOrder"
      : rangeDayCount > 366
        ? "rangeTooLong"
        : null;
  const rangeIsValid = rangeError === null && rangeIsComplete;

  const daily = useGetDailyReport(dailyDate);
  const range = useGetRangeReport(
    {
      from: rangeFrom ?? undefined,
      to: rangeTo ?? undefined,
    },
    { enabled: rangeIsValid },
  );

  const dailyData = daily.data;
  const rangeData = range.data as DailyReportRange | undefined;
  const loading = daily.isLoading || range.isLoading;
  const error = daily.isError || range.isError;

  const showDaily = view === "daily";
  const showRange = view === "range";

  const dailyHasData = showDaily && Boolean(dailyData);
  const rangeHasData = showRange && Boolean(rangeData);

  function exportDailyReport(): void {
    if (!dailyData) return;

    downloadCsv(`daily-report-${dailyData.date}.csv`, [
      [t("csv.reportType"), t("csv.daily")],
      [t("csv.date"), formatCalendarDate(dailyData.date, locale)],
      [t("csv.currency"), dailyData.currency],
      [t("csv.totalRevenueKurus"), dailyData.totalKurus],
      [t("csv.totalTipKurus"), dailyData.tipTotalKurus ?? 0],
      [t("csv.billsClosed"), dailyData.billCount],
      [],
      [t("csv.billType"), t("csv.count")],
      ...dailyData.billTypeCounts.map((billType) => [
        t(`billTypes.${billType.billType.toLowerCase()}`),
        billType.count,
      ]),
      [],
      [t("csv.product"), t("csv.unitsSold"), t("csv.totalKurus")],
      ...dailyData.products.map((product) => [
        product.productName,
        product.quantity,
        product.totalKurus,
      ]),
    ]);
  }

  function exportRangeReport(): void {
    if (!rangeData) return;

    downloadCsv(`range-report-${rangeData.from}-${rangeData.to}.csv`, [
      [t("csv.reportType"), t("csv.range")],
      [t("csv.from"), formatCalendarDate(rangeData.from, locale)],
      [t("csv.to"), formatCalendarDate(rangeData.to, locale)],
      [t("csv.currency"), currency],
      [t("csv.grandTotalKurus"), rangeData.grandTotalKurus],
      [t("csv.billsClosed"), rangeData.grandBillCount],
      [t("csv.totalVatKurus"), rangeData.totalVatKurus],
      [t("csv.totalDiscountKurus"), rangeData.totalDiscountKurus],
      [t("csv.totalTipKurus"), rangeData.tipTotalKurus ?? 0],
      [],
      [
        t("csv.paymentMethod"),
        t("csv.totalKurus"),
        t("csv.vatKurus"),
        t("csv.discountKurus"),
        t("csv.tipKurus"),
      ],
      ...rangeData.paymentMethodTotals.map((paymentMethod) => [
        t(`paymentMethods.${paymentMethod.method.toLowerCase()}`),
        paymentMethod.totalKurus,
        paymentMethod.vatKurus,
        paymentMethod.discountKurus,
        paymentMethod.tipTotalKurus ?? 0,
      ]),
      [],
      [t("csv.billType"), t("csv.count")],
      ...rangeData.billTypeTotals.map((billType) => [
        t(`billTypes.${billType.billType.toLowerCase()}`),
        billType.count,
      ]),
    ]);
  }

  if (loading && !dailyHasData && !rangeHasData) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (error && !dailyHasData && !rangeHasData) {
    return (
      <Banner
        variant="error"
        title={t("errorTitle")}
        description={t("errorBody")}
      />
    );
  }

  const currency = dailyHasData ? dailyData!.currency : "TRY";

  return (
    <main
      data-report-workspace="true"
      className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-5 px-4 py-5 pb-8 sm:gap-6 sm:px-6 sm:py-8"
    >
      <header className="relative isolate overflow-hidden rounded-3xl border bg-card/80 p-5 shadow-sm sm:p-7">
        <div className="absolute -right-16 -top-20 -z-10 size-56 rounded-full bg-primary/10 blur-3xl" />
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight break-words sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-prose text-base leading-7 text-muted-foreground">
          {t("body")}
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          <p className="rounded-2xl border bg-background/60 px-3 py-2">
            {t("businessDateNote")}
          </p>
          <p className="rounded-2xl border bg-background/60 px-3 py-2">
            {t("excludedRecordsNote")}
          </p>
        </div>
      </header>

      {overview}

      {/* View selector */}
      <div
        role="tablist"
        aria-label={t("viewSelector")}
        className="grid min-w-0 grid-cols-2 gap-1 rounded-2xl border bg-card/70 p-1.5 text-muted-foreground shadow-sm sm:max-w-md sm:p-2"
      >
        <button
          type="button"
          role="tab"
          id="daily-report-tab"
          aria-selected={showDaily}
          aria-controls="daily-report-panel"
          onClick={() => setView("daily")}
          className={`touch-target min-w-0 rounded-xl px-3 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${showDaily ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-accent/50"}`}
        >
          {t("dailyView")}
        </button>
        <button
          type="button"
          role="tab"
          id="range-report-tab"
          aria-selected={showRange}
          aria-controls="range-report-panel"
          onClick={() => setView("range")}
          className={`touch-target min-w-0 rounded-xl px-3 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${showRange ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-accent/50"}`}
        >
          {t("rangeView")}
        </button>
      </div>

      {/* Daily report */}
      {showDaily && (
        <section
          id="daily-report-panel"
          role="tabpanel"
          aria-labelledby="daily-report-tab"
          className="grid grid-cols-1 min-w-0 gap-4 md:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)] md:items-start lg:gap-6"
        >
          <div className="min-w-0">
            <div className="rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6 md:sticky md:top-4">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
                    {t("dailyView")}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold">
                    {t("dailyTitle")}
                  </h2>
                </div>
                <span
                  className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"
                  aria-hidden="true"
                >
                  📊
                </span>
              </div>
              <p className="text-base leading-7 text-muted-foreground">
                {t("dailyBody")}
              </p>
              <div className="mt-5 grid min-w-0 gap-2">
                <label
                  htmlFor="daily-date"
                  className="text-sm font-semibold text-muted-foreground"
                >
                  {t("date")}
                </label>
                <DateInput
                  id="daily-date"
                  label={t("date")}
                  value={dailyDate}
                  onValueChange={setDailyDate}
                  min="2020-01-01"
                  className="min-w-0 h-12 w-full rounded-xl border bg-background px-3 py-2 text-base text-muted-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                />
                <button
                  type="button"
                  onClick={() => setDailyDate(formatBusinessDate())}
                  className="touch-target-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
                >
                  {t("today")}
                </button>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            {dailyHasData && dailyData ? (
              <article className="rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
                <div className="flex min-w-0 items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold">
                      {formatCalendarDate(dailyData.date, locale)}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("dateCurrency", { currency })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={exportDailyReport}
                      className="touch-target inline-flex items-center justify-center rounded-xl border px-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {t("exportCsv")}
                    </button>
                    <span className="hidden size-14 place-items-center rounded-2xl bg-primary/10 text-primary sm:grid">
                      <span aria-hidden="true" className="size-7">
                        📊
                      </span>
                    </span>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <article className="rounded-2xl border bg-secondary/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("totalRevenue")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      <Money
                        amountKurus={dailyData.totalKurus}
                        currency={currency}
                        locale={locale}
                      />
                    </p>
                  </article>
                  <article className="rounded-2xl border bg-secondary/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("billsClosed")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      {dailyData.billCount}
                    </p>
                  </article>
                  <article className="rounded-2xl border bg-secondary/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("averageBill")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      {dailyData.billCount > 0
                        ? formatMoney(
                            Math.round(
                              dailyData.totalKurus / dailyData.billCount,
                            ),
                            currency,
                            locale,
                          )
                        : formatMoney(0, currency, locale)}
                    </p>
                  </article>
                  {dailyData.tipTotalKurus !== undefined && (
                    <article className="rounded-2xl border bg-secondary/70 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                        {t("totalTips")}
                      </p>
                      <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                        <Money
                          amountKurus={dailyData.tipTotalKurus}
                          currency={currency}
                          locale={locale}
                        />
                      </p>
                    </article>
                  )}
                </div>

                {/* Bill type breakdown */}
                <div className="mt-6">
                  <h4 className="text-sm font-semibold">
                    {t("billTypesTitle")}
                  </h4>
                  <div className="mt-3 grid gap-2">
                    {dailyData.billTypeCounts.length > 0 ? (
                      dailyData.billTypeCounts.map((bt) => (
                        <div
                          key={bt.billType}
                          className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-background p-3"
                        >
                          <span className="min-w-0 truncate text-base">
                            {billTypeIcon(bt.billType)}{" "}
                            {t(`billTypes.${bt.billType.toLowerCase()}`)}
                          </span>
                          <span className="shrink-0 text-base font-semibold whitespace-nowrap">
                            {bt.count}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-base text-muted-foreground">
                        {t("billTypesNone")}
                      </p>
                    )}
                  </div>
                </div>

                {dailyData.billTypeCounts.length > 0 && (
                  <ReportBarChart
                    title={t("dailyChartTitle")}
                    items={dailyData.billTypeCounts.map((billType) => ({
                      label: `${billTypeIcon(billType.billType)} ${t(`billTypes.${billType.billType.toLowerCase()}`)}`,
                      value: billType.count,
                    }))}
                    formatValue={(value) => String(value)}
                  />
                )}

                {/* Product sales */}
                <div className="mt-6">
                  <h4 className="text-sm font-semibold">
                    {t("productSalesTitle")}
                  </h4>
                  <div className="mt-3">
                    {dailyData.products.length > 0 ? (
                      <div className="grid gap-2">
                        {dailyData.products.map((p) => (
                          <div
                            key={p.productName}
                            className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-background p-3"
                          >
                            <div className="min-w-0 flex-col gap-1">
                              <p className="text-base truncate font-medium">
                                {p.productName}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {t("unitsSold", { count: p.quantity })}
                              </p>
                            </div>
                            <p className="shrink-0 text-base font-semibold whitespace-nowrap">
                              <Money
                                amountKurus={p.totalKurus}
                                currency={currency}
                                locale={locale}
                              />
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-base text-muted-foreground">
                        {t("productSalesNone")}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-2xl border border-dashed p-6 text-base text-muted-foreground lg:min-h-[320px]">
                <p className="text-center">{t("noDailyData")}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Range report */}
      {showRange && (
        <section
          id="range-report-panel"
          role="tabpanel"
          aria-labelledby="range-report-tab"
          className="grid grid-cols-1 min-w-0 gap-4 md:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)] md:items-start lg:gap-6"
        >
          <div className="min-w-0">
            <div className="rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6 md:sticky md:top-4">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
                    {t("rangeView")}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold">
                    {t("rangeTitle")}
                  </h2>
                </div>
                <span
                  className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"
                  aria-hidden="true"
                >
                  📈
                </span>
              </div>
              <p className="text-base leading-7 text-muted-foreground">
                {t("rangeBody")}
              </p>
              <div className="mt-5 grid min-w-0 gap-4">
                <div className="grid min-w-0 gap-2">
                  <label
                    htmlFor="range-from"
                    className="text-sm font-semibold text-muted-foreground"
                  >
                    {t("fromDate")}
                  </label>
                  <DateInput
                    id="range-from"
                    label={t("fromDate")}
                    value={rangeFrom ?? ""}
                    onValueChange={(value) => setRangeFrom(value || null)}
                    min="2020-01-01"
                    aria-invalid={Boolean(rangeError)}
                    aria-describedby="range-validation"
                    className="min-w-0 h-12 w-full rounded-xl border bg-background px-3 py-2 text-base text-muted-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                  />
                </div>
                <div className="grid min-w-0 gap-2">
                  <label
                    htmlFor="range-to"
                    className="text-sm font-semibold text-muted-foreground"
                  >
                    {t("toDate")}
                  </label>
                  <DateInput
                    id="range-to"
                    label={t("toDate")}
                    value={rangeTo ?? ""}
                    onValueChange={(value) => setRangeTo(value || null)}
                    min="2020-01-01"
                    aria-invalid={Boolean(rangeError)}
                    aria-describedby="range-validation"
                    className="min-w-0 h-12 w-full rounded-xl border bg-background px-3 py-2 text-base text-muted-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                  />
                </div>
              </div>
              <div
                id="range-validation"
                aria-live="polite"
                className={`mt-5 rounded-2xl px-3 py-2 ${rangeError ? "border border-destructive/40 bg-destructive/10 text-destructive" : "bg-secondary/60"}`}
              >
                <span className="text-sm text-muted-foreground">
                  {rangeError
                    ? t(rangeError)
                    : rangeDayCount
                      ? `${t("maxDays")} · ${t("selectedDays", { count: rangeDayCount })}`
                      : t("maxDays")}
                </span>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            {rangeHasData && rangeData ? (
              <article className="rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
                <div className="flex min-w-0 items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold">
                      {t("rangePeriod", {
                        from: formatCalendarDate(rangeData.from, locale),
                        to: formatCalendarDate(rangeData.to, locale),
                      })}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("dateCurrency", { currency })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={exportRangeReport}
                      className="touch-target inline-flex items-center justify-center rounded-xl border px-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {t("exportCsv")}
                    </button>
                    <span className="hidden size-14 place-items-center rounded-2xl bg-primary/10 text-primary sm:grid">
                      <span aria-hidden="true" className="size-7">
                        📈
                      </span>
                    </span>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <article className="rounded-2xl border bg-secondary/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("grandTotal")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      <Money
                        amountKurus={rangeData.grandTotalKurus}
                        currency={currency}
                        locale={locale}
                      />
                    </p>
                  </article>
                  <article className="rounded-2xl border bg-secondary/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("billsClosed")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      {rangeData.grandBillCount}
                    </p>
                  </article>
                  <article className="rounded-2xl border bg-secondary/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("totalVat")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      <Money
                        amountKurus={rangeData.totalVatKurus}
                        currency={currency}
                        locale={locale}
                      />
                    </p>
                  </article>
                  <article className="rounded-2xl border bg-secondary/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("totalDiscount")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      <Money
                        amountKurus={rangeData.totalDiscountKurus}
                        currency={currency}
                        locale={locale}
                      />
                    </p>
                  </article>
                  {rangeData.tipTotalKurus !== undefined && (
                    <article className="rounded-2xl border bg-secondary/70 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                        {t("totalTips")}
                      </p>
                      <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                        <Money
                          amountKurus={rangeData.tipTotalKurus}
                          currency={currency}
                          locale={locale}
                        />
                      </p>
                    </article>
                  )}
                </div>

                {/* Payment methods */}
                <div className="mt-6">
                  <h4 className="text-sm font-semibold">
                    {t("paymentMethodsTitle")}
                  </h4>
                  <div className="mt-3 grid gap-2">
                    {rangeData.paymentMethodTotals.length > 0 ? (
                      rangeData.paymentMethodTotals.map((pm) => (
                        <div
                          key={pm.method}
                          className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-background p-3"
                        >
                          <span className="min-w-0 truncate text-base">
                            {t(`paymentMethods.${pm.method.toLowerCase()}`)}
                          </span>
                          <span className="shrink-0 text-right text-base font-semibold whitespace-nowrap">
                            <Money
                              amountKurus={pm.totalKurus}
                              currency={currency}
                              locale={locale}
                            />
                            {Boolean(pm.tipTotalKurus) && (
                              <span className="block text-sm font-normal text-muted-foreground">
                                {t("tipOfMethod", {
                                  amount: formatMoney(
                                    pm.tipTotalKurus!,
                                    currency,
                                    locale,
                                  ),
                                })}
                              </span>
                            )}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-base text-muted-foreground">
                        {t("paymentMethodsNone")}
                      </p>
                    )}
                  </div>
                </div>

                {rangeData.paymentMethodTotals.length > 0 && (
                  <ReportBarChart
                    title={t("rangeChartTitle")}
                    items={rangeData.paymentMethodTotals.map(
                      (paymentMethod) => ({
                        label: t(
                          `paymentMethods.${paymentMethod.method.toLowerCase()}`,
                        ),
                        value: paymentMethod.totalKurus,
                      }),
                    )}
                    formatValue={(value) =>
                      formatMoney(value, currency, locale)
                    }
                  />
                )}

                {/* Bill types */}
                <div className="mt-6">
                  <h4 className="text-sm font-semibold">
                    {t("billTypesTitle")}
                  </h4>
                  <div className="mt-3 grid gap-2">
                    {rangeData.billTypeTotals.length > 0 ? (
                      rangeData.billTypeTotals.map((bt) => (
                        <div
                          key={bt.billType}
                          className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-background p-3"
                        >
                          <span className="min-w-0 truncate text-base">
                            {billTypeIcon(bt.billType)}{" "}
                            {t(`billTypes.${bt.billType.toLowerCase()}`)}
                          </span>
                          <span className="shrink-0 text-base font-semibold whitespace-nowrap">
                            {bt.count}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-base text-muted-foreground">
                        {t("billTypesNone")}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-2xl border border-dashed p-6 text-base text-muted-foreground lg:min-h-[320px]">
                <p className="text-center">{t("noRangeData")}</p>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
