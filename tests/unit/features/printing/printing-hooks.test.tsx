// @vitest-environment jsdom
/*
 * Printing contract, query keys, realtime reconciliation, and hook tests
 * (Phase 20.1, backend Phase 21).
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  useCreateStation,
  useListPrintDevices,
  useListPrintJobs,
  useListStations,
  usePrinterStatus,
  usePrintSettings,
  useReprintJob,
  useUpdatePrintSettings,
} from "@/features/printing/hooks/printing-hooks";
import { printingKeys } from "@/features/printing/keys";
import {
  reconcilePrinterStatus,
  reconcilePrintJobUpdated,
} from "@/features/printing/realtime";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "01950000-0000-7000-8000-000000000001";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function makeOptions() {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  return {
    manager,
    client: createApiClient({
      baseUrl: API_BASE,
      getAccessToken: () => manager.getAccessToken(),
    }),
    businessId: BUSINESS_ID,
  };
}

function makeWrapper(queryClient = createQueryClient()) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("printingKeys", () => {
  it("scopes every key by businessId and query params", () => {
    expect(printingKeys.status(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "printing",
      "status",
    ]);
    expect(printingKeys.stations(BUSINESS_ID, true)).toEqual([
      "business",
      BUSINESS_ID,
      "printing",
      "stations",
      true,
    ]);
    expect(
      printingKeys.jobsList(BUSINESS_ID, { status: "FAILED", limit: 20 }),
    ).toEqual([
      "business",
      BUSINESS_ID,
      "printing",
      "jobs",
      "FAILED",
      null,
      null,
      null,
      20,
      null,
    ]);
  });
});

describe("printing realtime reconciliation", () => {
  it("invalidates printer status and devices on printer.status", () => {
    const qc = createQueryClient();
    const calls: unknown[] = [];
    const orig = qc.invalidateQueries.bind(qc);
    qc.invalidateQueries = ((filters?: { queryKey?: unknown }) => {
      calls.push(filters?.queryKey);
      return orig(filters);
    }) as typeof qc.invalidateQueries;

    reconcilePrinterStatus(qc, BUSINESS_ID, {
      deviceId: "dev-1",
      online: true,
      reason: "connected",
    });

    expect(calls).toContainEqual(printingKeys.status(BUSINESS_ID));
    expect(calls).toContainEqual(printingKeys.devices(BUSINESS_ID));
  });

  it("invalidates jobs and bill jobs on print.job.updated", () => {
    const qc = createQueryClient();
    const calls: unknown[] = [];
    const orig = qc.invalidateQueries.bind(qc);
    qc.invalidateQueries = ((filters?: { queryKey?: unknown }) => {
      calls.push(filters?.queryKey);
      return orig(filters);
    }) as typeof qc.invalidateQueries;

    reconcilePrintJobUpdated(qc, BUSINESS_ID, {
      id: "job-1",
      billId: "bill-1",
      stationId: "st-1",
      kind: "KITCHEN_TICKET",
      status: "PRINTED",
    });

    expect(calls).toContainEqual(printingKeys.jobs(BUSINESS_ID));
    expect(calls).toContainEqual(
      printingKeys.jobsByBill(BUSINESS_ID, "bill-1"),
    );
  });
});

describe("printing hooks", () => {
  it("reads status, stations, devices, jobs, and settings", async () => {
    server.use(
      http.get(`${API_BASE}/v1/printers/status`, () =>
        HttpResponse.json({ devices: [], stations: [] }),
      ),
      http.get(`${API_BASE}/v1/stations`, () =>
        HttpResponse.json({
          data: [
            {
              id: "st-1",
              name: "Kitchen",
              sortOrder: 0,
              isReceiptStation: false,
              archivedAt: null,
              createdAt: "2026-12-24T10:00:00.000Z",
              updatedAt: "2026-12-24T10:00:00.000Z",
            },
          ],
        }),
      ),
      http.get(`${API_BASE}/v1/print-devices`, () =>
        HttpResponse.json({ data: [] }),
      ),
      http.get(`${API_BASE}/v1/print-jobs`, () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get(`${API_BASE}/v1/print-settings`, () =>
        HttpResponse.json({ autoSendToKitchen: false, updatedAt: null }),
      ),
    );

    const opts = makeOptions();
    const wrapper = makeWrapper();
    const status = renderHook(() => usePrinterStatus(opts), { wrapper });
    const stations = renderHook(() => useListStations(opts), { wrapper });
    const devices = renderHook(() => useListPrintDevices(opts), { wrapper });
    const jobs = renderHook(() => useListPrintJobs(opts), { wrapper });
    const settings = renderHook(() => usePrintSettings(opts), { wrapper });

    await waitFor(() => expect(status.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(stations.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(devices.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(jobs.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(settings.result.current.isSuccess).toBe(true));
    expect(stations.result.current.data?.data[0]?.name).toBe("Kitchen");
    expect(settings.result.current.data?.autoSendToKitchen).toBe(false);
  });

  it("sends Idempotency-Key on reprint and supports station creation and settings update", async () => {
    let seenIdempotencyKey: string | null = null;
    server.use(
      http.post(`${API_BASE}/v1/stations`, async ({ request }) => {
        const body = (await request.json()) as { name: string };
        return HttpResponse.json(
          {
            id: "st-new",
            name: body.name,
            sortOrder: 1,
            isReceiptStation: false,
            archivedAt: null,
            createdAt: "2026-12-24T10:00:00.000Z",
            updatedAt: "2026-12-24T10:00:00.000Z",
          },
          { status: 201 },
        );
      }),
      http.post(`${API_BASE}/v1/print-jobs/:jobId/reprint`, ({ request }) => {
        seenIdempotencyKey = request.headers.get("Idempotency-Key");
        return HttpResponse.json(
          {
            id: "job-2",
            stationId: "st-1",
            stationName: "Kitchen",
            deviceId: "dev-1",
            printerName: "EPSON",
            paperWidth: 80,
            copies: 1,
            kind: "KITCHEN_TICKET",
            status: "QUEUED",
            billId: "bill-1",
            receiptId: null,
            payload: null,
            attempts: 0,
            errorCode: null,
            reprintOfId: "job-1",
            late: false,
            createdAt: "2026-12-24T10:00:00.000Z",
            deliveredAt: null,
            printedAt: null,
          },
          { status: 201 },
        );
      }),
      http.patch(`${API_BASE}/v1/print-settings`, async ({ request }) => {
        const body = (await request.json()) as { autoSendToKitchen: boolean };
        return HttpResponse.json({
          autoSendToKitchen: body.autoSendToKitchen,
          updatedAt: "2026-12-24T10:05:00.000Z",
        });
      }),
    );

    const opts = makeOptions();
    const wrapper = makeWrapper();
    const createStation = renderHook(() => useCreateStation(opts), { wrapper });
    const reprint = renderHook(() => useReprintJob(opts), { wrapper });
    const updateSettings = renderHook(() => useUpdatePrintSettings(opts), {
      wrapper,
    });

    const created = await createStation.result.current.mutateAsync({
      name: "Bar",
    });
    expect(created.name).toBe("Bar");

    await reprint.result.current.mutateAsync({
      jobId: "job-1",
      idempotencyKey: "reprint-key-12345678",
    });
    expect(seenIdempotencyKey).toBe("reprint-key-12345678");

    const updated = await updateSettings.result.current.mutateAsync({
      autoSendToKitchen: true,
    });
    expect(updated.autoSendToKitchen).toBe(true);
  });
});
