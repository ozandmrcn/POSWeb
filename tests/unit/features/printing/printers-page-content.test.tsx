// @vitest-environment jsdom
/*
 * Printers (POS Cloud) & stations workspace tests (Phase 20.3, backend 21):
 * - empty state with POS Cloud download CTA when no computers are paired;
 * - read-only view without PRINTERS_MANAGE hides write controls;
 * - full management view with PRINTERS_MANAGE supports station creation,
 *   revoke confirmation, reprint replay with Idempotency-Key, and auto-send.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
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
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { PrintersPageContent } from "@/features/printing/components/printers-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "01950000-0000-7000-8000-000000000001";

function renderPage(locale: "en" | "tr" = "en") {
  const qc = createQueryClient();
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "tr" ? trMessages : enMessages}
    >
      <QueryClientProvider client={qc}>
        <PrintersPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

function mockBase({
  role = "OWNER",
  permissions = ["PRINTERS_MANAGE"],
  devices = [] as Record<string, unknown>[],
  stations = [] as Record<string, unknown>[],
  jobs = [] as Record<string, unknown>[],
  autoSendToKitchen = false,
} = {}) {
  server.use(
    http.get(`${API_BASE}/v1/auth/me`, () =>
      HttpResponse.json({
        userId: "user-1",
        userName: "Owner",
        userEmail: "owner@example.test",
        userRole: role,
        businessId: BUSINESS_ID,
        permissions,
      }),
    ),
    http.get(`${API_BASE}/v1/printers/status`, () =>
      HttpResponse.json({
        devices: devices.map((d) => ({ ...d, online: true })),
        stations: stations.map((s) => ({
          stationId: s.id,
          name: s.name,
          isReceiptStation: s.isReceiptStation ?? false,
          route: null,
          ready: false,
        })),
      }),
    ),
    http.get(`${API_BASE}/v1/stations`, () =>
      HttpResponse.json({ data: stations }),
    ),
    http.get(`${API_BASE}/v1/print-devices`, () =>
      HttpResponse.json({ data: devices }),
    ),
    http.get(`${API_BASE}/v1/print-settings`, () =>
      HttpResponse.json({ autoSendToKitchen, updatedAt: null }),
    ),
    http.get(`${API_BASE}/v1/print-jobs`, () =>
      HttpResponse.json({
        data: jobs,
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
    http.get(`${API_BASE}/v1/categories`, () =>
      HttpResponse.json({
        data: [],
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
    http.get(`${API_BASE}/v1/products`, () =>
      HttpResponse.json({
        data: [],
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
  );
}

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  server.listen();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
  session.clearSession({ broadcast: false });
  vi.unstubAllEnvs();
});

describe("PrintersPageContent", () => {
  it("shows empty computer state with POS Cloud download link", async () => {
    mockBase();
    renderPage("en");
    expect(await screen.findByText(/No computer is paired yet/)).toBeTruthy();
    expect(
      screen.getAllByRole("link", { name: "Download POS Cloud" }).length,
    ).toBeGreaterThan(0);
  });

  it("hides management controls without PRINTERS_MANAGE", async () => {
    mockBase({
      role: "WAITER",
      permissions: [],
      stations: [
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
    });
    renderPage("en");
    expect(
      await screen.findByText(
        /Managing printers requires the printer management permission/,
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add station" })).toBeNull();
    expect(screen.queryByText("Send to the kitchen automatically")).toBeNull();
  });

  it("confirms revoking a computer and sends DELETE", async () => {
    let revokedId: string | null = null;
    mockBase({
      devices: [
        {
          id: "dev-1",
          name: "Counter PC",
          platform: "windows",
          appVersion: "1.0.0",
          printers: [{ name: "EPSON", isDefault: true }],
          createdAt: "2026-12-24T10:00:00.000Z",
          lastSeenAt: "2026-12-24T10:05:00.000Z",
        },
      ],
    });
    server.use(
      http.delete(`${API_BASE}/v1/print-devices/:deviceId`, ({ params }) => {
        revokedId = String(params.deviceId);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage("en");
    expect(await screen.findByText("Counter PC")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(
      screen.getByText(/Printing on this computer will stop immediately/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove computer" }));
    await waitFor(() => expect(revokedId).toBe("dev-1"));
  });

  it("reprints a recent job with an Idempotency-Key header", async () => {
    let seenKey: string | null = null;
    mockBase({
      jobs: [
        {
          id: "job-1",
          stationId: "st-1",
          stationName: "Kitchen",
          deviceId: "dev-1",
          printerName: "EPSON",
          paperWidth: 80,
          copies: 1,
          kind: "KITCHEN_TICKET",
          status: "FAILED",
          billId: "bill-1",
          receiptId: null,
          payload: null,
          attempts: 1,
          errorCode: "PAPER_OUT",
          reprintOfId: null,
          late: false,
          createdAt: "2026-12-24T10:00:00.000Z",
          deliveredAt: null,
          printedAt: null,
        },
      ],
    });
    server.use(
      http.post(`${API_BASE}/v1/print-jobs/:jobId/reprint`, ({ request }) => {
        seenKey = request.headers.get("Idempotency-Key");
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
            createdAt: "2026-12-24T10:05:00.000Z",
            deliveredAt: null,
            printedAt: null,
          },
          { status: 201 },
        );
      }),
    );
    renderPage("en");
    const reprintBtn = await screen.findByRole("button", { name: "Reprint" });
    fireEvent.click(reprintBtn);
    await waitFor(() => expect(seenKey).toBeTruthy());
  });

  it("renders Turkish copy cleanly", async () => {
    mockBase();
    renderPage("tr");
    expect(await screen.findByText("Yazıcılar")).toBeTruthy();
    expect(screen.getByText("Mutfağa otomatik gönder")).toBeTruthy();
  });
});
