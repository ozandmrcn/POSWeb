// @vitest-environment jsdom
/*
 * Dashboard printer status indicator tests (Phase 20.2, backend 21.3):
 * hidden with no stations, all three states (connected, partial, none),
 * popover menu showing stations + PC name + Open Printers link, both locales.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
import {
  deriveOverallPrinterState,
  PrinterStatusIndicator,
} from "@/features/printing/components/printer-status-indicator";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "01950000-0000-7000-8000-000000000001";

function renderIndicator(locale: "en" | "tr" = "en") {
  const qc = createQueryClient();
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "tr" ? trMessages : enMessages}
    >
      <QueryClientProvider client={qc}>
        <PrinterStatusIndicator />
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

function mockMe() {
  return http.get(`${API_BASE}/v1/auth/me`, () =>
    HttpResponse.json({
      userId: "user-1",
      userName: "Owner",
      userEmail: "owner@example.test",
      userRole: "OWNER",
      businessId: BUSINESS_ID,
    }),
  );
}

describe("deriveOverallPrinterState", () => {
  it("computes connected, partial, and none", () => {
    expect(deriveOverallPrinterState([])).toBe("none");
    expect(deriveOverallPrinterState([{ ready: true }, { ready: true }])).toBe(
      "connected",
    );
    expect(deriveOverallPrinterState([{ ready: true }, { ready: false }])).toBe(
      "partial",
    );
    expect(
      deriveOverallPrinterState([{ ready: false }, { ready: false }]),
    ).toBe("none");
  });
});

describe("PrinterStatusIndicator", () => {
  it("stays hidden when the business has no stations", async () => {
    server.use(
      mockMe(),
      http.get(`${API_BASE}/v1/printers/status`, () =>
        HttpResponse.json({ devices: [], stations: [] }),
      ),
    );
    const { container } = renderIndicator();
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(container.firstChild).toBeNull();
  });

  it("shows green connected state and opens station menu with PC name", async () => {
    server.use(
      mockMe(),
      http.get(`${API_BASE}/v1/printers/status`, () =>
        HttpResponse.json({
          devices: [
            {
              id: "dev-1",
              name: "Counter PC",
              platform: "windows",
              appVersion: "1.0.0",
              printers: [{ name: "EPSON", isDefault: true }],
              createdAt: "2026-12-24T10:00:00.000Z",
              lastSeenAt: "2026-12-24T10:05:00.000Z",
              online: true,
            },
          ],
          stations: [
            {
              stationId: "st-1",
              name: "Kitchen",
              isReceiptStation: false,
              route: { deviceId: "dev-1", printerName: "EPSON" },
              ready: true,
            },
          ],
        }),
      ),
    );
    renderIndicator("en");
    const trigger = await screen.findByRole("button", {
      name: "Printers connected",
    });
    expect(trigger.getAttribute("data-printer-status")).toBe("connected");
    fireEvent.click(trigger);
    expect(screen.getByText("Kitchen")).toBeTruthy();
    expect(screen.getByText("Counter PC · Connected")).toBeTruthy();
    expect(
      screen
        .getByRole("menuitem", { name: "Open Printers" })
        .getAttribute("href"),
    ).toBe("/printers");
  });

  it("shows amber partial state in Turkish", async () => {
    server.use(
      mockMe(),
      http.get(`${API_BASE}/v1/printers/status`, () =>
        HttpResponse.json({
          devices: [],
          stations: [
            {
              stationId: "st-1",
              name: "Mutfak",
              isReceiptStation: false,
              route: null,
              ready: true,
            },
            {
              stationId: "st-2",
              name: "Bar",
              isReceiptStation: false,
              route: null,
              ready: false,
            },
          ],
        }),
      ),
    );
    renderIndicator("tr");
    const trigger = await screen.findByRole("button", {
      name: "Bazı istasyonlarda yazıcı yok",
    });
    expect(trigger.getAttribute("data-printer-status")).toBe("partial");
  });
});
