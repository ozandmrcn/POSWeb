// @vitest-environment jsdom
/*
 * Hourly report hook tests (Web PLAN 16.6). Rendered with Testing Library
 * + MSW (tests/unit/api/handlers.ts): the hook runs against the backend
 * mocks with the session-authenticated client. Money stays integer kurus
 * on the wire and is only formatted at display time. Shapes come from
 * docs/openapi.json.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import type { HourlySales } from "@/lib/api/types";
import { reportKeys } from "@/features/reports/keys";
import { useGetHourlyReport } from "@/features/reports/hooks/use-get-hourly-report";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const HOURLY_DATE = "2026-01-01";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function makeManager() {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
}

function signedInManager() {
  const manager = makeManager();
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  return manager;
}

function makeWrapper(queryClient = createQueryClient()) {
  return function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function authenticatedClient(manager: SessionManager): ApiClient {
  return createApiClient({
    baseUrl: API_BASE,
    getAccessToken: () => manager.getAccessToken(),
  });
}

describe("reportKeys.hourly", () => {
  it("stays under the tenant prefix with the business slot", () => {
    expect(reportKeys.hourly(BUSINESS_ID, { date: HOURLY_DATE })).toEqual([
      "business",
      BUSINESS_ID,
      "reports",
      "hourly",
      HOURLY_DATE,
      null,
    ]);
  });

  it("keeps different dates apart in the key", () => {
    expect(reportKeys.hourly(BUSINESS_ID, { date: "2026-01-01" })).not.toEqual(
      reportKeys.hourly(BUSINESS_ID, { date: "2026-01-02" }),
    );
  });
});

describe("useGetHourlyReport", () => {
  it("returns the hourly sales and table occupancy", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetHourlyReport(HOURLY_DATE, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      date: HOURLY_DATE,
      timezone: "Europe/Istanbul",
      tableOccupancy: {
        totalTables: 8,
        occupiedTables: 3,
        freeTables: 5,
      },
    });
    const data = result.current.data as HourlySales;
    expect(data.buckets).toHaveLength(24);
    expect(data.buckets[0]).toMatchObject({ hour: 0, totalKurus: 0 });
    expect(data.buckets[12]).toMatchObject({ hour: 12, totalKurus: 134000 });
    expect(data.buckets.every((b) => b.hour >= 0 && b.hour <= 23)).toBe(true);
  });

  it("returns sparse minute buckets when includeMinutes is requested", async () => {
    server.use(
      http.get(`${API_BASE}/v1/reports/hourly`, () =>
        HttpResponse.json({
          date: HOURLY_DATE,
          timezone: "Europe/Istanbul",
          buckets: Array.from({ length: 24 }, (_, hour) => ({
            hour,
            totalKurus: 0,
            billCount: 0,
            discountTotalKurus: 0,
            vatTotalKurus: 0,
          })),
          tableOccupancy: {
            totalTables: 8,
            occupiedTables: 3,
            freeTables: 5,
          },
          minuteBuckets: {
            "08:30": { hour: 8, minute: 30, totalKurus: 9800, billCount: 3 },
          },
        }),
      ),
    );
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetHourlyReport(HOURLY_DATE, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          includeMinutes: true,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = result.current.data as HourlySales;
    expect(Object.values(data.minuteBuckets ?? {})).toContainEqual({
      hour: 8,
      minute: 30,
      totalKurus: 9800,
      billCount: 3,
    });
  });

  it("keeps working for a legacy hourly response without minute buckets", async () => {
    server.use(
      http.get(`${API_BASE}/v1/reports/hourly`, () =>
        HttpResponse.json({
          date: HOURLY_DATE,
          timezone: "Europe/Istanbul",
          buckets: Array.from({ length: 24 }, (_, hour) => ({
            hour,
            totalKurus: 0,
            billCount: 0,
            discountTotalKurus: 0,
            vatTotalKurus: 0,
          })),
          tableOccupancy: {
            totalTables: 8,
            occupiedTables: 3,
            freeTables: 5,
          },
        }),
      ),
    );
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetHourlyReport(HOURLY_DATE, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect((result.current.data as HourlySales).minuteBuckets).toBeUndefined();
  });

  it("stays disabled without a date", async () => {
    const manager = signedInManager();
    const disabled = renderHook(() => useGetHourlyReport(null, { manager }), {
      wrapper: makeWrapper(),
    });

    expect(disabled.result.current.fetchStatus).toBe("idle");
  });
});
