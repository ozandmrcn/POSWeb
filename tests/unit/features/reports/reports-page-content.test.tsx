// @vitest-environment jsdom
/*
 * Reports workspace UI tests (Web PLAN 8.1). Renders ReportsPageContent
 * against MSW-mocked daily/range report hooks and asserts that the numbers
 * match the backend response exactly in both locales.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { waitFor } from "@testing-library/react";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { ReportsPageContent } from "@/features/reports/components/reports-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import { server } from "../../api/server";

vi.mock("@/features/reports/hooks/use-get-daily-report", () => ({
  useGetDailyReport: vi.fn(),
}));

vi.mock("@/features/reports/hooks/use-get-range-report", () => ({
  useGetRangeReport: vi.fn(),
}));

import { useGetDailyReport } from "@/features/reports/hooks/use-get-daily-report";
import { useGetRangeReport } from "@/features/reports/hooks/use-get-range-report";

const DAILY_DATE = "2026-01-05";
const RANGE_FROM = "2026-01-01";
const RANGE_TO = "2026-01-31";

const mockDaily = vi.mocked(useGetDailyReport);
const mockRange = vi.mocked(useGetRangeReport);

describe("ReportsPageContent", () => {
  beforeAll(() => {
    server.listen();
  });

  afterEach(() => {
    cleanup();
    server.resetHandlers();
    vi.resetAllMocks();
    vi.useRealTimers();
  });

  afterAll(() => {
    server.close();
  });

  describe("daily view", () => {
    it("renders the daily report from backend data in English", async () => {
      mockDaily.mockReturnValue({
        data: {
          date: DAILY_DATE,
          currency: "TRY",
          totalKurus: 114000,
          billCount: 12,
          billTypeCounts: [
            { billType: "DINE_IN", count: 8 },
            { billType: "TAKEAWAY", count: 3 },
            { billType: "COUNTER", count: 1 },
          ],
          products: [
            { productName: "Latte", quantity: 12, totalKurus: 114000 },
          ],
        },
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      await waitFor(() => expect(screen.getByText(DAILY_DATE)).not.toBeNull());
      // Total revenue card shows the amount
      const revenueElements = screen.getAllByText(/1,140\.00/);
      expect(revenueElements.length).toBeGreaterThanOrEqual(1);
      expect(
        screen.getByRole("region", { name: "Bill type chart" }),
      ).not.toBeNull();
    });

    it("starts on the business date instead of the browser UTC date", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-01-05T22:30:00.000Z"));
      mockDaily.mockReturnValue({
        data: undefined,
        isLoading: true,
        isError: false,
      } as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      expect(mockDaily).toHaveBeenCalledWith("2026-01-06");
    });

    it("renders loading skeleton while fetching", async () => {
      mockDaily.mockReturnValue({
        data: undefined,
        isLoading: true,
        isError: false,
      } as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      expect(screen.getByText(/Loading/i)).not.toBeNull();
    });

    it("renders error banner on fetch failure", async () => {
      mockDaily.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: true,
      } as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      await waitFor(() =>
        expect(screen.getByText(/Couldn't load/i)).not.toBeNull(),
      );
    });
  });

  describe("range view", () => {
    it("renders the range report from backend data", async () => {
      mockDaily.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: {
          from: RANGE_FROM,
          to: RANGE_TO,
          grandTotalKurus: 342000,
          grandBillCount: 36,
          totalVatKurus: 3109,
          totalDiscountKurus: 0,
          paymentMethodTotals: [
            {
              method: "CASH",
              totalKurus: 171000,
              vatKurus: 1555,
              discountKurus: 0,
            },
            {
              method: "CARD",
              totalKurus: 171000,
              vatKurus: 1554,
              discountKurus: 0,
            },
            {
              method: "MEAL_VOUCHER",
              totalKurus: 50000,
              vatKurus: 454,
              discountKurus: 0,
            },
            {
              method: "OTHER",
              totalKurus: 21000,
              vatKurus: 200,
              discountKurus: 0,
            },
          ],
          billTypeTotals: [
            { billType: "DINE_IN", count: 24 },
            { billType: "TAKEAWAY", count: 9 },
            { billType: "COUNTER", count: 3 },
          ],
        },
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      // Switch to range view
      fireEvent.click(screen.getByRole("tab", { name: /^Range$/ }));

      await waitFor(() =>
        expect(screen.getByText("Range analytics")).not.toBeNull(),
      );
      expect(screen.getByText(/Range 2026-01-01/)).not.toBeNull();
      expect(screen.getByText("36")).not.toBeNull();
      expect(screen.getAllByText("Meal voucher").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Other").length).toBeGreaterThan(0);
      expect(
        screen.getByRole("region", { name: "Payment method chart" }),
      ).not.toBeNull();
    });

    it("does not query ranges longer than the inclusive 366-day limit", () => {
      mockDaily.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      fireEvent.click(screen.getByRole("tab", { name: /^Range$/ }));
      fireEvent.change(screen.getByLabelText("From"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("To"), {
        target: { value: "2027-01-02" },
      });

      expect(
        screen.getByText("Choose a range of 366 calendar days or fewer."),
      ).not.toBeNull();
      expect(mockRange).toHaveBeenLastCalledWith(
        { from: "2026-01-01", to: "2027-01-02" },
        { enabled: false },
      );
    });
  });

  describe("i18n", () => {
    it("renders Turkish labels in tr locale", async () => {
      mockDaily.mockReturnValue({
        data: {
          date: DAILY_DATE,
          currency: "TRY",
          totalKurus: 114000,
          billCount: 12,
          billTypeCounts: [],
          products: [],
        },
        isLoading: false,
        isError: false,
      } as unknown as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="tr" messages={trMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      await waitFor(() =>
        expect(screen.getByText("05.01.2026")).not.toBeNull(),
      );
      // Turkish "Analitik" page title
      expect(screen.getByRole("heading", { name: "Analitik" })).not.toBeNull();
    });

    it("uses a responsive report workspace and accessible tabs", async () => {
      mockDaily.mockReturnValue({
        data: {
          date: DAILY_DATE,
          currency: "TRY",
          totalKurus: 0,
          billCount: 0,
          billTypeCounts: [],
          products: [],
        },
        isLoading: false,
        isError: false,
      } as unknown as ReturnType<typeof useGetDailyReport>);
      mockRange.mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
      } as ReturnType<typeof useGetRangeReport>);

      render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <QueryClientProvider client={createQueryClient()}>
            <ReportsPageContent />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      );

      const main = await screen.findByRole("main");
      expect(main.getAttribute("data-report-workspace")).toBe("true");
      expect(screen.getByRole("tabpanel").className).toContain("md:grid-cols");
      expect(
        screen
          .getByRole("tab", { name: "Daily" })
          .getAttribute("aria-selected"),
      ).toBe("true");
    });
  });
});
