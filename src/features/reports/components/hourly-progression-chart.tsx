/*
 * Today's sales from left to right (Web PLAN 24.2, backend Phase 25): a soft
 * bar per hour (00-23) and one line through the minutes that had closed bills,
 * so rises and dips inside an hour stay visible. Without minute data the line
 * joins the hourly totals instead; no point is invented. An hour can be
 * pointed at, tapped or focused to read its exact times and amounts. Plain
 * SVG, lazy-loaded so phones do not carry chart code until it is shown.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { HourlyBucket, HourlySales, MinuteBucket } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";

interface HourlyProgressionChartProps {
  buckets: HourlyBucket[];
  currency: string;
  locale: string;
  minuteBuckets?: HourlySales["minuteBuckets"];
}

const SLOT = 32;
const BAR_WIDTH = 24;
const PLOT_LEFT = 16;
const PLOT_TOP = 24; // room for the peak value
const PLOT_HEIGHT = 200;
const BASE = PLOT_TOP + PLOT_HEIGHT;
const CHART_WIDTH = PLOT_LEFT * 2 + 24 * SLOT;
const CHART_HEIGHT = BASE + 28; // room for the hour labels

const pad2 = (value: number) => value.toString().padStart(2, "0");
/** Left edge of an hour's slot. */
const slotX = (hour: number) => PLOT_LEFT + hour * SLOT;

export function HourlyProgressionChart({
  buckets,
  currency,
  locale,
  minuteBuckets,
}: HourlyProgressionChartProps) {
  const t = useTranslations("OverviewPage");
  const [selected, setSelected] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const sorted = [...buckets].sort((a, b) => a.hour - b.hour);
  const minutes = Object.values(minuteBuckets ?? {}).sort(
    (a: MinuteBucket, b: MinuteBucket) =>
      a.hour - b.hour || a.minute - b.minute,
  );
  const max = Math.max(...sorted.map((bucket) => bucket.totalKurus), 0);
  const money = (kurus: number) => formatMoney(kurus, currency, locale);
  const y = (kurus: number) => BASE - (kurus / Math.max(max, 1)) * PLOT_HEIGHT;

  const points = minutes.length
    ? minutes.map((minute) => ({
        x: slotX(minute.hour) + (minute.minute / 60) * SLOT,
        y: y(minute.totalKurus),
        label: t("minuteTitle", {
          time: `${pad2(minute.hour)}:${pad2(minute.minute)}`,
          amount: money(minute.totalKurus),
          count: minute.billCount,
        }),
        key: `${minute.hour}:${minute.minute}`,
      }))
    : max > 0
      ? sorted.map((bucket) => ({
          x: slotX(bucket.hour) + SLOT / 2,
          y: y(bucket.totalKurus),
          label: null,
          key: String(bucket.hour),
        }))
      : [];

  // A narrow screen opens at the latest sale, not at an empty midnight.
  const lastHour = sorted.findLast((bucket) => bucket.totalKurus > 0)?.hour;
  useEffect(() => {
    const element = scroller.current;
    if (element && lastHour !== undefined)
      element.scrollLeft = slotX(lastHour + 1) - element.clientWidth;
  }, [lastHour]);

  const summary = (bucket: HourlyBucket) =>
    t("hourSummary", {
      hour: pad2(bucket.hour),
      amount: money(bucket.totalKurus),
      count: bucket.billCount,
    });
  const chosen = sorted.find((bucket) => bucket.hour === selected);

  return (
    <section
      aria-labelledby="overview-hourly-heading"
      className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm"
    >
      <h3 id="overview-hourly-heading" className="text-base font-semibold">
        {t("hourlySales")}
      </h3>
      <p className="text-sm text-muted-foreground">
        {minutes.length ? t("legendMinutes") : t("legendHours")}
      </p>
      {/* The chart keeps a readable size and scrolls inside its own box. */}
      <div ref={scroller} className="mt-2 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="group"
          aria-label={t("hourlyChartLabel")}
          className="block w-full min-w-[50rem] text-primary"
        >
          {max > 0 && (
            <text
              x={PLOT_LEFT}
              y={PLOT_TOP - 8}
              className="fill-muted-foreground text-xs"
            >
              {money(max)}
            </text>
          )}
          <line
            x1={PLOT_LEFT}
            x2={CHART_WIDTH - PLOT_LEFT}
            y1={BASE}
            y2={BASE}
            className="stroke-border"
          />
          {sorted.map((bucket) => (
            <g key={bucket.hour}>
              {bucket.totalKurus > 0 && (
                <rect
                  data-hour-bar={bucket.hour}
                  x={slotX(bucket.hour) + (SLOT - BAR_WIDTH) / 2}
                  y={y(bucket.totalKurus)}
                  width={BAR_WIDTH}
                  height={BASE - y(bucket.totalKurus)}
                  rx={4}
                  fill="currentColor"
                  opacity={selected === bucket.hour ? 0.45 : 0.2}
                />
              )}
              <text
                x={slotX(bucket.hour) + SLOT / 2}
                y={BASE + 18}
                textAnchor="middle"
                className="fill-muted-foreground text-xs"
              >
                {pad2(bucket.hour)}
              </text>
            </g>
          ))}
          {points.length > 1 && (
            <polyline
              points={points
                .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
                .join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          )}
          {points.map((point) => (
            <circle
              key={point.key}
              cx={point.x}
              cy={point.y}
              r={3}
              fill="currentColor"
            >
              {point.label && <title>{point.label}</title>}
            </circle>
          ))}
          {sorted.map((bucket) => (
            <rect
              key={bucket.hour}
              role="button"
              tabIndex={0}
              aria-label={summary(bucket)}
              aria-pressed={selected === bucket.hour}
              x={slotX(bucket.hour)}
              y={PLOT_TOP}
              width={SLOT}
              height={CHART_HEIGHT - PLOT_TOP}
              fill="transparent"
              onClick={() => setSelected(bucket.hour)}
              onFocus={() => setSelected(bucket.hour)}
              onPointerEnter={() => setSelected(bucket.hour)}
              className="cursor-pointer outline-none focus-visible:stroke-ring focus-visible:stroke-2"
            />
          ))}
        </svg>
      </div>
      <div role="status" className="mt-2 min-h-12 text-sm">
        {chosen ? (
          <>
            <p className="font-semibold tabular-nums">{summary(chosen)}</p>
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground tabular-nums">
              {minutes
                .filter((minute) => minute.hour === chosen.hour)
                .map((minute) => (
                  <li key={minute.minute}>
                    {t("minuteTitle", {
                      time: `${pad2(minute.hour)}:${pad2(minute.minute)}`,
                      amount: money(minute.totalKurus),
                      count: minute.billCount,
                    })}
                  </li>
                ))}
            </ul>
          </>
        ) : (
          <p className="text-muted-foreground">{t("pickHour")}</p>
        )}
      </div>
    </section>
  );
}
