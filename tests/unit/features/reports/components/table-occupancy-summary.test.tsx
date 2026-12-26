// @vitest-environment jsdom
/*
 * Table occupancy radial summary unit tests (Web PLAN 24.2). The values
 * come straight from the hourly report; the tests cover an empty floor, a
 * partial occupancy and a full floor, plus both locales, through the real
 * next-intl messages. No occupancy math is expected to disagree with the
 * server-supplied counts.
 */
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import enMessages from "../../../../../messages/en.json";
import trMessages from "../../../../../messages/tr.json";
import { TableOccupancySummary } from "@/features/reports/components/table-occupancy-summary";
import type { TableOccupancy } from "@/lib/api/types";

function renderOccupancy(
  occupancy: TableOccupancy,
  locale: "en" | "tr" = "en",
) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <TableOccupancySummary occupancy={occupancy} />
    </NextIntlClientProvider>,
  );
}

describe("TableOccupancySummary", () => {
  it("renders an empty floor without a filled arc", () => {
    renderOccupancy({ totalTables: 0, occupiedTables: 0, freeTables: 0 });
    expect(
      screen.getByRole("img", { name: "0 of 0 tables occupied" }),
    ).toBeTruthy();
    expect(screen.getByText("Total tables")).toBeTruthy();
    expect(screen.getByText("Occupied tables")).toBeTruthy();
    expect(screen.getByText("Free tables")).toBeTruthy();
  });

  it("renders partial occupancy from the server counts", () => {
    renderOccupancy({ totalTables: 8, occupiedTables: 3, freeTables: 5 });
    expect(
      screen.getByRole("img", { name: "3 of 8 tables occupied" }),
    ).toBeTruthy();
    expect(screen.getAllByText("3").length).toBeGreaterThan(0);
    expect(screen.getByText("5")).toBeTruthy();
  });

  it("renders a full floor and Turkish labels", () => {
    renderOccupancy({ totalTables: 8, occupiedTables: 8, freeTables: 0 }, "tr");
    expect(
      screen.getByRole("img", { name: "8 masanın 8 tanesi dolu" }),
    ).toBeTruthy();
    expect(screen.getByText("Toplam masa")).toBeTruthy();
    expect(screen.getByText("Dolu masa")).toBeTruthy();
    expect(screen.getByText("Boş masa")).toBeTruthy();
  });
});
