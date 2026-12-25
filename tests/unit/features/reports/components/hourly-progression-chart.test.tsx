// @vitest-environment jsdom
/*
 * Hourly progression chart unit tests (Web PLAN 24.2). The chart is plain
 * SVG, so these tests assert the 00-23 hour nodes, one polyline per hour
 * that has sparse minutes, a tooltip per minute with HH:mm/amount/bill
 * count, and that missing `minuteBuckets` draw no ticks instead of faked
 * zeros. Both locales render through the real next-intl messages; the
 * hidden per-hour summary list is covered too. The components are
 * dependency-free, so no chart library mocks are needed.
 */
import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import enMessages from "../../../../../messages/en.json";
import trMessages from "../../../../../messages/tr.json";
import { HourlyProgressionChart } from "@/features/reports/components/hourly-progression-chart";
import type { HourlyBucket, MinuteBucket } from "@/lib/api/types";

const EN_LABEL = "Hourly sales progression, 00-23, revenue in the API currency";
const TR_LABEL = "Saatlik satış ilerlemesi, 00-23, gelir API para biriminde";

const buckets: HourlyBucket[] = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  totalKurus: hour === 8 ? 34000 : hour === 12 ? 134000 : 0,
  billCount: hour === 8 ? 5 : hour === 12 ? 18 : 0,
  discountTotalKurus: 0,
  vatTotalKurus: 0,
}));

const zeroBuckets: HourlyBucket[] = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  totalKurus: 0,
  billCount: 0,
  discountTotalKurus: 0,
  vatTotalKurus: 0,
}));

const minuteBuckets: Record<string, MinuteBucket> = {
  "08:30": { hour: 8, minute: 30, totalKurus: 9800, billCount: 3 },
  "12:20": { hour: 12, minute: 20, totalKurus: 45000, billCount: 7 },
};

function renderChart(
  props: Partial<React.ComponentProps<typeof HourlyProgressionChart>> = {},
  locale: "en" | "tr" = "en",
) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <HourlyProgressionChart
        buckets={buckets}
        currency="TRY"
        locale={locale}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

function chartSvg(name: string | RegExp): Element {
  return screen.getByRole("img", { name });
}

function titles(svg: Element): string[] {
  return Array.from(svg.querySelectorAll("title")).map(
    (title) => title.textContent ?? "",
  );
}

describe("HourlyProgressionChart", () => {
  it("renders the 00-23 hour nodes with accessible totals", () => {
    renderChart();
    const svg = chartSvg(EN_LABEL);
    const axisLabels = Array.from(svg.querySelectorAll("text")).filter((text) =>
      /^\d{2}$/.test(text.textContent ?? ""),
    );
    expect(axisLabels.map((text) => text.textContent)).toEqual(
      Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0")),
    );

    const hourTitles = titles(svg).filter((title) => /^\d{2}: /.test(title));
    expect(hourTitles).toHaveLength(24);
    expect(hourTitles[0]).toMatch(/^00: /);
    expect(hourTitles[11]).toMatch(/^12: /);
    expect(hourTitles[23]).toMatch(/^23: /);
  });

  it("draws each sparse minute with an HH:mm amount and bill-count tooltip", () => {
    renderChart({ minuteBuckets });
    const svg = chartSvg(EN_LABEL);
    const all = titles(svg);

    const minute30 = all.find((title) => title.startsWith("08:30"));
    expect(minute30).toMatch(/08:30/);
    expect(minute30).toMatch(/9,800|9800/);
    expect(minute30).toMatch(/3 bills/);

    const minute20 = all.find((title) => title.startsWith("12:20"));
    expect(minute20).toMatch(/12:20/);
    expect(minute20).toMatch(/45,000|45000/);
    expect(minute20).toMatch(/7 bills/);

    // One polyline per hour that has minutes, connecting them left-to-right.
    expect(svg.querySelectorAll("polyline")).toHaveLength(2);
  });

  it("renders Turkish minute tooltips and the hidden hour summary list", () => {
    renderChart({ minuteBuckets }, "tr");
    const svg = chartSvg(TR_LABEL);
    const all = titles(svg);
    expect(all.find((title) => title.startsWith("08:30"))).toMatch(/fiş/);
    expect(screen.getAllByRole("listitem")).toHaveLength(24);
    expect(screen.getByText(/^12 — .*— 18 fiş$/)).toBeTruthy();
  });

  it("draws no minute ticks when minuteBuckets is absent", () => {
    renderChart({ minuteBuckets: null });
    const svg = chartSvg(EN_LABEL);
    expect(titles(svg).some((title) => /^\d{2}:\d{2} /.test(title))).toBe(
      false,
    );
    expect(svg.querySelectorAll("polyline")).toHaveLength(0);
  });

  it("renders an empty day without a peak or minute progression", () => {
    renderChart({ buckets: zeroBuckets });
    const svg = chartSvg(EN_LABEL);
    expect(titles(svg)).toHaveLength(24);
    expect(svg.querySelectorAll("polyline")).toHaveLength(0);
    expect(within(svg as HTMLElement).queryByText(/₺/)).toBeNull();
  });
});
