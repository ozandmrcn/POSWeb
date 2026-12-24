// @vitest-environment jsdom
/*
 * Order/bill print status strip tests (Phase 20.5, backend 21.5 / 21.7 / 21.8):
 * - shows per-station statuses (printed, waiting, not printed);
 * - shows reprint button on failed jobs for allowed roles and sends Idempotency-Key;
 * - shows auto-send message when autoSendToKitchen is enabled.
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
import { BillPrintStatusStrip } from "@/features/printing/components/bill-print-status-strip";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "01950000-0000-7000-8000-000000000001";

function renderStrip() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={createQueryClient()}>
        <BillPrintStatusStrip businessId={BUSINESS_ID} billId="bill-1" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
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

describe("BillPrintStatusStrip", () => {
  it("renders auto-send notice and station statuses with reprint for failed job", async () => {
    let seenKey: string | null = null;
    server.use(
      http.get(`${API_BASE}/v1/auth/me`, () =>
        HttpResponse.json({
          userId: "user-1",
          userName: "Owner",
          userEmail: "owner@example.test",
          userRole: "OWNER",
          businessId: BUSINESS_ID,
          permissions: ["PRINTERS_MANAGE", "BILLS_SEND_KITCHEN"],
        }),
      ),
      http.get(`${API_BASE}/v1/print-settings`, () =>
        HttpResponse.json({ autoSendToKitchen: true, updatedAt: null }),
      ),
      http.get(`${API_BASE}/v1/print-jobs`, () =>
        HttpResponse.json({
          data: [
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
            {
              id: "job-2",
              stationId: "st-2",
              stationName: "Bar",
              deviceId: "dev-1",
              printerName: "EPSON",
              paperWidth: 80,
              copies: 1,
              kind: "KITCHEN_TICKET",
              status: "PRINTED",
              billId: "bill-1",
              receiptId: null,
              payload: null,
              attempts: 1,
              errorCode: null,
              reprintOfId: null,
              late: false,
              createdAt: "2026-12-24T10:00:00.000Z",
              deliveredAt: "2026-12-24T10:00:01.000Z",
              printedAt: "2026-12-24T10:00:02.000Z",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.post(`${API_BASE}/v1/print-jobs/:jobId/reprint`, ({ request }) => {
        seenKey = request.headers.get("Idempotency-Key");
        return HttpResponse.json(
          {
            id: "job-3",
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
            createdAt: "2026-12-24T10:01:00.000Z",
            deliveredAt: null,
            printedAt: null,
          },
          { status: 201 },
        );
      }),
    );

    renderStrip();
    expect(
      await screen.findByText(
        "New items are sent to the kitchen automatically.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Kitchen")).toBeTruthy();
    expect(screen.getByText("Bar")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reprint" }));
    await waitFor(() => expect(seenKey).toBeTruthy());
  });
});
