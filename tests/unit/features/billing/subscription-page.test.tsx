// @vitest-environment jsdom
/*
 * Subscription workspace UI tests (Web PLAN 16.11). The "Go to profile"
 * link navigates inside the user session, and the workspace switcher changes
 * the active business through the same-origin `/api/auth/switch-business`
 * endpoint: no admin session is involved, and the POS route guard still owns
 * entitlement routing (NONE / READ_ONLY / FULL) for every page including
 * `/subscription`. MSW remains the API boundary.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { http, HttpResponse } from "msw";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import enMessages from "../../../../messages/en.json";
import { SubscriptionPageContent } from "@/features/billing/components/subscription-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";

const pushMock = vi.fn();

// Mock the app router link so clicking it proves it stays in the user session
// (same next-intn locale prefix, no admin/login round trip).
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href} onClick={() => pushMock(href)}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: pushMock }),
  usePathname: () => "/en/subscription",
}));

let activeBusinessId = "business-1";
let switchedTo: string | null = null;

const meFixture = (businessId: string | null) => ({
  userId: "user-1",
  userName: "Test User",
  userEmail: "user@example.test",
  userRole: "OWNER",
  businessId,
  businessName: businessId === "business-1" ? "Cafe Yesil" : "Cafe Mavi",
  businessStatus: "ACTIVE",
  accessEndsAt: null,
  activeSessionId: "session-1",
  avatarUrl: null,
  defaultAvatarId: null,
});

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);
  server.listen();
});

beforeEach(() => {
  server.use(
    http.get(`${API_BASE}/v1/auth/me`, () =>
      HttpResponse.json(meFixture(activeBusinessId)),
    ),
    http.post(`${API_BASE}/api/auth/switch-business`, async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as {
        businessId?: string;
      };
      switchedTo = body.businessId ?? null;
      return HttpResponse.json({
        accessToken: "access-biz-2",
        sessionId: "session-1",
        expiresIn: 900,
        activeBusinessId: body.businessId ?? "business-2",
        businesses: [
          {
            businessId: body.businessId ?? "business-2",
            businessName: "Cafe Mavi",
            role: "OWNER",
            status: "ACTIVE",
          },
        ],
      });
    }),
  );
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  session.clearSession({ broadcast: false });
  pushMock.mockClear();
  activeBusinessId = "business-1";
  switchedTo = null;
});

afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function renderPage() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={createQueryClient()}>
        <SubscriptionPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

function businessHandlers() {
  return [
    http.get(`${API_BASE}/v1/businesses`, () =>
      HttpResponse.json({
        data: [
          {
            businessId: "business-1",
            businessName: "Cafe Yesil",
            role: "OWNER",
            status: "ACTIVE",
          },
          {
            businessId: "business-2",
            businessName: "Cafe Mavi",
            role: "CASHIER",
            status: "ACTIVE",
          },
        ],
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
    http.get(`${API_BASE}/v1/businesses/business-1`, () =>
      HttpResponse.json({
        businessId: "business-1",
        businessName: "Cafe Yesil",
        role: "OWNER",
        status: "ACTIVE",
        accessLevel: "FULL",
        accessEndsAt: null,
        closed: false,
      }),
    ),
    http.get(`${API_BASE}/v1/businesses/business-2`, () =>
      HttpResponse.json({
        businessId: "business-2",
        businessName: "Cafe Mavi",
        role: "CASHIER",
        status: "ACTIVE",
        accessLevel: "READ_ONLY",
        accessEndsAt: null,
        closed: false,
      }),
    ),
    http.get(`${API_BASE}/v1/billing/plans`, () =>
      HttpResponse.json({
        data: [
          {
            code: "cafe-monthly",
            name: "Cafe Monthly",
            description: "Monthly cafe plan",
            interval: "MONTHLY",
            priceKurus: 49900,
            currency: "TRY",
          },
        ],
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
  ];
}

describe("SubscriptionPageContent", () => {
  it("shows a Go to profile link that stays in the user session", async () => {
    session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    server.use(...businessHandlers());

    renderPage();

    const link = await screen.findByRole("link", { name: /Go to profile/i });
    expect(link.getAttribute("href")).toMatch(/\/profile$/);

    fireEvent.click(link);
    expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/\/profile$/));
  });

  it("lists the user's businesses and switches the active workspace", async () => {
    session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    server.use(...businessHandlers());

    renderPage();

    // The header shows the active business; before it resolves, every row is
    // non-active and gets a button. Wait for exactly one button so the click
    // targets the non-active Cafe Mavi row.
    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: /Switch to this workspace/i }),
      ).toHaveLength(1);
    });

    const switchButton = screen.getByRole("button", {
      name: /Switch to this workspace/i,
    });
    expect((switchButton as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(switchButton);
    activeBusinessId = "business-2";

    await waitFor(() => {
      expect(switchedTo).toBe("business-2");
    });

    // The page stays on the subscription workspace and reflects the new
    // active business; the formerly active workspace can be switched back.
    await waitFor(() => {
      expect(
        screen.getAllByRole("heading", { level: 2, name: "Cafe Mavi" }),
      ).toHaveLength(1);
    });
    expect(
      screen.getAllByRole("button", { name: /Switch to this workspace/i }),
    ).toHaveLength(1);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("shows a backend-mapped error when the workspace switch fails", async () => {
    session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    server.use(...businessHandlers());
    server.use(
      http.post(`${API_BASE}/api/auth/switch-business`, () =>
        HttpResponse.json(
          { error: { code: "VALIDATION_FAILED", message: "Bad request." } },
          { status: 400 },
        ),
      ),
    );

    renderPage();

    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: /Switch to this workspace/i }),
      ).toHaveLength(1);
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Switch to this workspace/i }),
    );

    await waitFor(() => {
      expect(
        screen.getAllByText(/Some details need correction/i).length,
      ).toBeGreaterThan(0);
    });
    expect(screen.getByRole("link", { name: /Go to profile/i })).toBeTruthy();
  });
});
