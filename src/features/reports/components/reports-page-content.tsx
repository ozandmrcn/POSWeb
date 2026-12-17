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
import { useState } from "react";
import { Banner } from "@/components/banner";
import { Money } from "@/components/money";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useGetDailyReport } from "../hooks/use-get-daily-report";
import { useGetRangeReport } from "../hooks/use-get-range-report";
import type { DailyReportRange } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";

type ReportView = "daily" | "range";

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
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

export function ReportsPageContent() {
  const t = useTranslations("ReportsPage");
  const locale = useLocale();
  const [view, setView] = useState<ReportView>("daily");

  const [dailyDate, setDailyDate] = useState(todayDate());
  const [rangeFrom, setRangeFrom] = useState<string | null>(null);
  const [rangeTo, setRangeTo] = useState<string | null>(null);

  const daily = useGetDailyReport(dailyDate);
  const range = useGetRangeReport({
    from: rangeFrom ?? undefined,
    to: rangeTo ?? undefined,
  });

  const dailyData = daily.data;
  const rangeData = range.data as DailyReportRange | undefined;
  const loading = daily.isLoading || range.isLoading;
  const error = daily.isError || range.isError;

  const showDaily = view === "daily";
  const showRange = view === "range";

  const dailyHasData = showDaily && Boolean(dailyData);
  const rangeHasData = showRange && Boolean(rangeData);

  if (loading && !dailyHasData && !rangeHasData) {
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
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
      </header>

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
          className="grid min-w-0 gap-4 md:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)] md:items-start lg:gap-6"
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
                <input
                  id="daily-date"
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  min="2020-01-01"
                  className="min-w-0 h-12 w-full rounded-xl border bg-background px-3 py-2 text-base text-muted-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                />
                <button
                  type="button"
                  onClick={() => setDailyDate(todayDate())}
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
                    <h3 className="text-lg font-semibold">{dailyData.date}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("dateCurrency", { currency })}
                    </p>
                  </div>
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <span aria-hidden="true" className="size-7">
                      📊
                    </span>
                  </span>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
          className="grid min-w-0 gap-4 md:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)] md:items-start lg:gap-6"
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
                  <input
                    id="range-from"
                    type="date"
                    value={rangeFrom ?? ""}
                    onChange={(e) => setRangeFrom(e.target.value || null)}
                    min="2020-01-01"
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
                  <input
                    id="range-to"
                    type="date"
                    value={rangeTo ?? ""}
                    onChange={(e) => setRangeTo(e.target.value || null)}
                    min="2020-01-01"
                    className="min-w-0 h-12 w-full rounded-xl border bg-background px-3 py-2 text-base text-muted-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                  />
                </div>
              </div>
              <div className="mt-5 rounded-2xl bg-secondary/60 px-3 py-2">
                <span className="text-sm text-muted-foreground">
                  {t("maxDays")}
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
                        from: rangeData.from,
                        to: rangeData.to,
                      })}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("dateCurrency", { currency })}
                    </p>
                  </div>
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <span aria-hidden="true" className="size-7">
                      📈
                    </span>
                  </span>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
                          <span className="shrink-0 text-base font-semibold whitespace-nowrap">
                            <Money
                              amountKurus={pm.totalKurus}
                              currency={currency}
                              locale={locale}
                            />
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
