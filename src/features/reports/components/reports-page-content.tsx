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
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>

      {/* View selector */}
      <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-background p-2 text-muted-foreground sm:p-2.5">
        <button
          type="button"
          role="switch"
          aria-checked={showDaily}
          onClick={() => setView("daily")}
          className={`min-w-0 flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${showDaily ? "bg-primary text-primary-foreground" : "hover:bg-accent/50"}`}
        >
          {t("dailyView")}
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={showRange}
          onClick={() => setView("range")}
          className={`min-w-0 flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${showRange ? "bg-primary text-primary-foreground" : "hover:bg-accent/50"}`}
        >
          {t("rangeView")}
        </button>
      </div>

      {/* Daily report */}
      {showDaily && (
        <section className="flex min-w-0 flex-col gap-4 lg:flex-row">
          <div className="min-w-0 flex-shrink-0 lg:w-[320px]">
            <div className="rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
              <h2 className="text-xl font-semibold">{t("dailyTitle")}</h2>
              <p className="mt-1 text-base text-muted-foreground">
                {t("dailyBody")}
              </p>
              <div className="mt-4 flex min-w-0 items-end gap-2">
                <label className="text-sm font-medium text-muted-foreground">
                  {t("date")}
                </label>
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  min="2020-01-01"
                  className="min-w-0 flex-1 h-11 rounded-xl border bg-background px-3 py-2 text-base focus:outline-2 focus:outline-offset-2 focus:outline-ring text-muted-foreground sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setDailyDate(todayDate())}
                  className="shrink-0 touch-target-primary inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] sm:px-4"
                >
                  {t("today")}
                </button>
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1 flex-col gap-4 lg:ml-6">
            {dailyHasData && dailyData ? (
              <article className="rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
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

                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <article className="rounded-xl border bg-secondary p-4">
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
                  <article className="rounded-xl border bg-secondary p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("billsClosed")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      {dailyData.billCount}
                    </p>
                  </article>
                  <article className="rounded-xl border bg-secondary p-4">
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
                          className="flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-background p-3"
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
                            className="flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-background p-3"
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
        <section className="flex min-w-0 flex-col gap-4 lg:flex-row">
          <div className="min-w-0 flex-shrink-0 lg:w-[320px]">
            <div className="rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
              <h2 className="text-xl font-semibold">{t("rangeTitle")}</h2>
              <p className="mt-1 text-base text-muted-foreground">
                {t("rangeBody")}
              </p>
              <div className="mt-4 flex min-w-0 flex-col gap-2">
                <div className="flex min-w-0 items-end gap-2">
                  <label className="text-sm font-medium text-muted-foreground">
                    {t("fromDate")}
                  </label>
                  <input
                    type="date"
                    value={rangeFrom ?? ""}
                    onChange={(e) => setRangeFrom(e.target.value || null)}
                    min="2020-01-01"
                    className="min-w-0 flex-1 h-11 rounded-xl border bg-background px-3 py-2 text-base focus:outline-2 focus:outline-offset-2 focus:outline-ring text-muted-foreground sm:text-sm"
                  />
                </div>
                <div className="flex min-w-0 items-end gap-2">
                  <label className="text-sm font-medium text-muted-foreground">
                    {t("toDate")}
                  </label>
                  <input
                    type="date"
                    value={rangeTo ?? ""}
                    onChange={(e) => setRangeTo(e.target.value || null)}
                    min="2020-01-01"
                    className="min-w-0 flex-1 h-11 rounded-xl border bg-background px-3 py-2 text-base focus:outline-2 focus:outline-offset-2 focus:outline-ring text-muted-foreground sm:text-sm"
                  />
                </div>
              </div>
              <div className="mt-3 flex min-w-0 items-center gap-2">
                <span className="shrink-0 text-sm text-muted-foreground">
                  {t("maxDays")}
                </span>
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1 flex-col gap-4 lg:ml-6">
            {rangeHasData && rangeData ? (
              <article className="rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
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

                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <article className="rounded-xl border bg-secondary p-4">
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
                  <article className="rounded-xl border bg-secondary p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {t("billsClosed")}
                    </p>
                    <p className="mt-2 text-2xl font-semibold whitespace-nowrap">
                      {rangeData.grandBillCount}
                    </p>
                  </article>
                  <article className="rounded-xl border bg-secondary p-4">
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
                  <article className="rounded-xl border bg-secondary p-4">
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
                          className="flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-background p-3"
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
                          className="flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-background p-3"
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
