// @vitest-environment jsdom
/*
 * Report hook tests (Web PLAN 3.1g). Rendered with Testing Library + MSW
 * (tests/unit/api/handlers.ts): the report hook runs against the backend
 * mocks with the session-authenticated client. Money stays integer kurus
 * on the wire and is only formatted at display time. Shapes come from
 * `docs/openapi.json`.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import type { DailyReport } from "@/lib/api/types";
import { reportKeys } from "@/features/reports/keys";
import { useGetDailyReport } from "@/features/reports/hooks/use-get-daily-report";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const REPORT_DATE = "2026-01-01";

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

describe("reportKeys", () => {
  it("stays under the tenant prefix with the business slot", () => {
    expect(reportKeys.daily(BUSINESS_ID, REPORT_DATE)).toEqual([
      "business",
      BUSINESS_ID,
      "reports",
      "daily",
      REPORT_DATE,
    ]);
  });

  it("keeps different dates apart in the key", () => {
    expect(reportKeys.daily(BUSINESS_ID, "2026-01-01")).not.toEqual(
      reportKeys.daily(BUSINESS_ID, "2026-01-02"),
    );
  });
});

describe("report read hooks", () => {
  it("useGetDailyReport returns the daily report", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetDailyReport(REPORT_DATE, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      date: REPORT_DATE,
      currency: "TRY",
      totalKurus: 114000,
      billCount: 12,
    });
    expect((result.current.data as DailyReport).products).toHaveLength(1);
  });

  it("useGetDailyReport stays disabled without a date", async () => {
    const manager = signedInManager();
    const disabled = renderHook(() => useGetDailyReport(null, { manager }), {
      wrapper: makeWrapper(),
    });

    expect(disabled.result.current.fetchStatus).toBe("idle");
  });
});
