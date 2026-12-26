// @vitest-environment jsdom
/*
 * Hourly progression chart (Web PLAN 24.2): 00-23 hour nodes, one line through
 * the sparse minutes (or through the hourly totals without them), and an hour
 * readout reachable by pointer and keyboard, in both locales.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";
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
  return screen.getByRole("group", { name });
}

function titles(svg: Element): string[] {
  return Array.from(svg.querySelectorAll("title")).map(
    (title) => title.textContent ?? "",
  );
}

afterEach(cleanup);

describe("HourlyProgressionChart", () => {
  it("renders the 00-23 hour nodes as buttons with their totals", () => {
    renderChart();
    const svg = chartSvg(EN_LABEL);
    const axisLabels = Array.from(svg.querySelectorAll("text")).filter((text) =>
      /^\d{2}$/.test(text.textContent ?? ""),
    );
    expect(axisLabels).toHaveLength(24);
    const hours = within(svg as HTMLElement).getAllByRole("button");
    expect(hours).toHaveLength(24);
    expect(hours[12]?.getAttribute("aria-label")).toMatch(/^12 .*18 bills/);
  });

  it("draws one line through the minutes of the whole day", () => {
    renderChart({ minuteBuckets: Object.values(minuteBuckets) });
    const svg = chartSvg(EN_LABEL);

    expect(svg.querySelectorAll("polyline")).toHaveLength(1);
    expect(svg.querySelectorAll("circle")).toHaveLength(2);
    expect(titles(svg)[0]).toMatch(/^08:30 .*98[.,]00.*3 bills/);
  });

  it("reads out the minutes of a focused hour in Turkish", () => {
    renderChart({ minuteBuckets }, "tr");
    const hour = within(chartSvg(TR_LABEL) as HTMLElement).getAllByRole(
      "button",
    )[12]!;

    fireEvent.focus(hour);

    const readout = screen.getByRole("status");
    expect(readout.textContent).toContain("12:20");
    expect(readout.textContent).toContain("fiş");
  });

  it("joins the hourly totals when there are no minutes", () => {
    renderChart({ minuteBuckets: null });
    const svg = chartSvg(EN_LABEL);
    expect(titles(svg)).toHaveLength(0);
    expect(svg.querySelectorAll("circle")).toHaveLength(24);
  });

  it("draws no line or bars on an empty day", () => {
    renderChart({ buckets: zeroBuckets });
    const svg = chartSvg(EN_LABEL);
    expect(svg.querySelectorAll("polyline")).toHaveLength(0);
    expect(svg.querySelectorAll("[data-hour-bar]")).toHaveLength(0);
  });
});
