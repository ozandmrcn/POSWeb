// @vitest-environment jsdom
/*
 * Regression tests for QR menu management page links (Web PLAN 16.14).
 *
 * The in-app "Show to customer" preview link opens
 * `${window.location.origin}${menu.menuPath}`, so it always resolves to the
 * current origin (localhost in local dev, the app origin in production)
 * instead of leaking a stale origin such as a Tailscale URL. The window read
 * happens in the click handler, not during render, so the component stays
 * SSR-safe.
 *
 * The card link and "Copy link" use `menu.menuUrl`, which the backend pins to
 * `PUBLIC_WEB_URL` (falling back to `CORS_ORIGINS[0]`) whenever no origin
 * hint is sent; they fall back to the relative `menuPath` when `menuUrl` is
 * null. The locale-less `/qr-menu/{id}` path contract is unchanged.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { NextIntlClientProvider } from "next-intl";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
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
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { QrMenusPageContent } from "@/features/qr-menus/components/qr-menus-page-content";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { server } from "../../api/server";

vi.mock("@/lib/copy-to-clipboard", () => ({
  copyTextToClipboard: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "biz-1";
const QR_MENU_ID = "qr-1";

const mePayload = {
  userId: "u-1",
  name: "Owner",
  email: "owner@cafe.test",
  businessId: BUSINESS_ID,
  businessName: "Cafe Mavi",
  userRole: "OWNER",
  businessStatus: "ACTIVE",
};

const qrImageDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function qrMenusHandler(menuUrl: string | null) {
  return http.get(`${API_BASE}/v1/qr-menus`, () =>
    HttpResponse.json({
      data: [
        {
          id: QR_MENU_ID,
          name: "Ana Menü",
          isActive: true,
          menuPath: `/qr-menu/${QR_MENU_ID}`,
          menuUrl,
          qrImageUrl: null,
          qrImageDataUrl,
          productIds: [],
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
      ],
    }),
  );
}

function renderPage(locale: "en" | "tr", menuUrl: string | null) {
  session.adoptTokens({ accessToken: "tok-1", expiresIn: 900 });
  const messages = locale === "en" ? enMessages : trMessages;
  server.use(
    http.get(`${API_BASE}/v1/auth/me`, () => HttpResponse.json(mePayload)),
    http.get(`${API_BASE}/v1/products`, () =>
      HttpResponse.json({
        data: [],
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
    qrMenusHandler(menuUrl),
  );
  const queryClient = createQueryClient();
  render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <QueryClientProvider client={queryClient}>
        <QrMenusPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  return messages;
}

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  // Vitest runs without globals, so Testing Library does not clean up the DOM
  // on its own; leftover screens would satisfy the next test's queries early.
  cleanup();
  vi.restoreAllMocks();
  server.resetHandlers();
  // clearSession() is synchronous. signOut() awaits the logout request first,
  // so un-awaited it would drop the token the next test has just adopted.
  session.clearSession();
});

afterAll(() => {
  server.close();
});

describe("QrMenusPage links", () => {
  it("opens the in-app preview link at the current origin and keeps printed links relative (en)", async () => {
    const openSpy = vi.spyOn(window, "open");
    const messages = renderPage("en", null);

    await screen.findByRole("heading", { name: "Ana Menü" });

    const cardLink = screen.getByText("/qr-menu/qr-1");
    expect(cardLink.getAttribute("href")).toBe("/qr-menu/qr-1");

    const previewLink = screen.getByText(messages.QrMenusPage.showToCustomer);
    fireEvent.click(previewLink);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(
      `${window.location.origin}/qr-menu/qr-1`,
      "_blank",
    );
  });

  it("opens the in-app preview link at the current origin (tr)", async () => {
    const openSpy = vi.spyOn(window, "open");
    renderPage("tr", null);

    await screen.findByRole("heading", { name: "Ana Menü" });

    const previewLink = screen.getByText(trMessages.QrMenusPage.showToCustomer);
    fireEvent.click(previewLink);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(
      `${window.location.origin}/qr-menu/qr-1`,
      "_blank",
    );
  });

  it("pins the card link and copy action to menuUrl (PUBLIC_WEB_URL) when set", async () => {
    const pinnedUrl = "https://pub.example.test/qr-menu/qr-1";
    renderPage("en", pinnedUrl);

    await screen.findByRole("heading", { name: "Ana Menü" });

    const cardLink = screen.getByText("/qr-menu/qr-1");
    expect(cardLink.getAttribute("href")).toBe(pinnedUrl);

    const copyButton = screen.getByRole("button", {
      name: enMessages.QrMenusPage.copyLink,
    });
    fireEvent.click(copyButton);
    expect(copyTextToClipboard).toHaveBeenCalledWith(pinnedUrl);
    await waitFor(() => {
      expect(screen.queryByText(enMessages.QrMenusPage.copied)).not.toBeNull();
    });
  });

  it("falls back to the relative menuPath when menuUrl is null", async () => {
    renderPage("en", null);

    await screen.findByRole("heading", { name: "Ana Menü" });

    const cardLink = screen.getByText("/qr-menu/qr-1");
    expect(cardLink.getAttribute("href")).toBe("/qr-menu/qr-1");

    const copyButton = screen.getByRole("button", {
      name: enMessages.QrMenusPage.copyLink,
    });
    fireEvent.click(copyButton);
    expect(copyTextToClipboard).toHaveBeenCalledWith("/qr-menu/qr-1");
  });
});
