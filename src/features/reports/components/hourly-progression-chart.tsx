/*
 * Hourly sales progression chart for the Overview screen (Web PLAN 16.6,
 * backend Phase 25).
 *
 * A left-to-right bar chart of the 24 hourly buckets (00-23) returned by
 * `GET /v1/reports/hourly`, with optional sparse minute buckets plotted as
 * thin ticks inside each hour when `includeMinutes` was requested. Every
 * bar height and label comes from the server response; no data is invented
 * on the client. Intentionally kept dependency-free (plain SVG) and
 * lazy-loaded by the Overview page so the mobile bundle does not carry
 * chart code until it is shown.
 */
"use client";

import { useTranslations } from "next-intl";
import type { HourlyBucket, MinuteBucket } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";

interface HourlyProgressionChartProps {
  buckets: HourlyBucket[];
  currency: string;
  locale: string;
  minuteBuckets?: Record<string, MinuteBucket> | null;
}

const CHART_WIDTH = 760;
const CHART_HEIGHT = 300;
const PLOT_LEFT = 16;
const PLOT_BOTTOM = 42; // space for hour labels
const PLOT_TOP = 20; // space for the peak value label
const BAR_WIDTH = 26;
const BAR_GAP = 4;

function plotX(index: number): number {
  return PLOT_LEFT + index * (BAR_WIDTH + BAR_GAP);
}

function pad2(value: number): string {
  return value.toString().padStart(2, "0");
}

function formatMinute(bucket: MinuteBucket): string {
  return `${pad2(bucket.hour)}:${pad2(bucket.minute)}`;
}

export function HourlyProgressionChart({
  buckets,
  currency,
  locale,
  minuteBuckets,
}: HourlyProgressionChartProps) {
  const t = useTranslations("OverviewPage");
  const sorted = [...buckets].sort((a, b) => a.hour - b.hour);
  const max = Math.max(...sorted.map((bucket) => bucket.totalKurus), 0);
  const plotHeight = CHART_HEIGHT - PLOT_TOP - PLOT_BOTTOM;
  const peak = max > 0 ? formatMoney(max, currency, locale) : null;

  // Sparse minutes are keyed by "HH:mm"; group them per hour so each hour
  // draws one small polyline connecting the minutes that had closed bills.
  // Missing minutes stay missing: the chart never fakes a zero sale.
  const minutesByHour = new Map<number, MinuteBucket[]>();
  for (const minute of Object.values(minuteBuckets ?? {})) {
    const list = minutesByHour.get(minute.hour) ?? [];
    list.push(minute);
    minutesByHour.set(minute.hour, list);
  }
  for (const list of minutesByHour.values()) {
    list.sort((a, b) => a.minute - b.minute);
  }

  const minuteX = (baseX: number, minute: MinuteBucket) =>
    baseX + (minute.minute / 60) * BAR_WIDTH;
  const minuteY = (minute: MinuteBucket) =>
    CHART_HEIGHT -
    PLOT_BOTTOM -
    Math.max(1, (minute.totalKurus / Math.max(max, 1)) * plotHeight);

  return (
    <section aria-labelledby="overview-hourly-heading" className="mt-4">
      <h2 id="overview-hourly-heading" className="sr-only">
        {t("hourlySales")}
      </h2>
      <div className="w-full overflow-x-auto">
        <svg
          width={CHART_WIDTH}
          height={CHART_HEIGHT}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={t("hourlyChartLabel")}
          className="w-full max-w-none"
        >
          {/* Peak value reference at the top left. */}
          {peak && (
            <text
              x={PLOT_LEFT}
              y={PLOT_TOP - 4}
              className="text-[10px] text-muted-foreground"
            >
              {peak}
            </text>
          )}
          <g className="text-primary">
            {sorted.map((bucket) => {
              const barHeight =
                max > 0
                  ? Math.max(1, (bucket.totalKurus / max) * plotHeight)
                  : 1;
              const y = CHART_HEIGHT - PLOT_BOTTOM - barHeight;
              const x = plotX(bucket.hour);
              const label = `${bucket.hour
                .toString()
                .padStart(2, "0")}: ${formatMoney(
                bucket.totalKurus,
                currency,
                locale,
              )}`;
              const hourMinutes = minutesByHour.get(bucket.hour) ?? [];
              return (
                <g key={bucket.hour} className="cursor-pointer">
                  <title>{label}</title>
                  <desc>{label}</desc>
                  <rect
                    x={x}
                    y={y}
                    width={BAR_WIDTH}
                    height={barHeight}
                    fill="currentColor"
                    aria-label={label}
                  />
                  {hourMinutes.length > 0 && (
                    <polyline
                      points={hourMinutes
                        .map(
                          (minute) =>
                            `${minuteX(x, minute).toFixed(2)},${minuteY(
                              minute,
                            ).toFixed(2)}`,
                        )
                        .join(" ")}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.5}
                      opacity={0.85}
                    />
                  )}
                  {hourMinutes.map((minute) => (
                    <line
                      key={minute.minute}
                      x1={minuteX(x, minute)}
                      y1={CHART_HEIGHT - PLOT_BOTTOM}
                      x2={minuteX(x, minute)}
                      y2={minuteY(minute)}
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <title>
                        {t("minuteTitle", {
                          time: formatMinute(minute),
                          amount: formatMoney(
                            minute.totalKurus,
                            currency,
                            locale,
                          ),
                          count: minute.billCount,
                        })}
                      </title>
                    </line>
                  ))}
                </g>
              );
            })}
          </g>
          {/* Hour labels along the bottom (00-23). */}
          {sorted.map((bucket) => (
            <text
              key={bucket.hour}
              x={plotX(bucket.hour) + BAR_WIDTH / 2}
              y={CHART_HEIGHT - PLOT_BOTTOM + 16}
              className="text-[10px] text-muted-foreground"
              textAnchor="middle"
            >
              {bucket.hour.toString().padStart(2, "0")}
            </text>
          ))}
        </svg>
      </div>
      <ul className="sr-only">
        {sorted.map((bucket) => (
          <li key={bucket.hour}>
            {t("hourSummary", {
              hour: pad2(bucket.hour),
              amount: formatMoney(bucket.totalKurus, currency, locale),
              count: bucket.billCount,
            })}
          </li>
        ))}
      </ul>
    </section>
  );
}
