// @vitest-environment jsdom
/*
 * Invite page: code entry (typed or scanned), previewing who sent the invite,
 * normal register/login while keeping the invite on screen, joining with one
 * click via `POST /v1/staff-invites/accept`, switching to the business, error
 * mapping (ALREADY_MEMBER, MEMBERSHIP_INACTIVE, INVALID_INVITE, network, 429),
 * double-tap protection, reload after registration, and declining.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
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
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { InviteRedeemPageContent } from "@/features/staff/components/invite-redeem-page-content";
import {
  clearPendingInvite,
  setPendingInvite,
} from "@/features/staff/pending-invite";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const scan = vi.hoisted(() => ({ text: "" }));

vi.mock("@/i18n/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/features/bills/components/camera-barcode-scanner", () => ({
  CameraBarcodeScanner: ({
    open,
    onDetected,
  }: {
    open: boolean;
    onDetected: (text: string) => void;
  }) =>
    open ? (
      <button type="button" onClick={() => onDetected(scan.text)}>
        fake scan
      </button>
    ) : null,
}));
vi.mock("@/features/auth/hooks/auth-client", async () => {
  const { createApiClient } = await import("@/lib/api/client");
  const client = createApiClient({ baseUrl: "http://localhost:3000" });
  return {
    createSameOriginAuthClient: () => client,
    createSameOriginAuthenticatedClient: () => client,
    sameOriginAuthClient: client,
  };
});

const API_BASE = "http://localhost:3000";
const CODE = "Abc_123-defghijklmnopqrs";
const PREVIEW_EXPIRES_AT = "2026-12-31T10:00:00.000Z";
const TARGET_BUSINESS_ID = "01950000-0000-7000-8000-000000000099";

/** Requests in the order the backend received them. */
let calls: { path: string; url: string; body: Record<string, unknown> }[] = [];

function useBackend({
  loginStatus = 200,
  registerStatus = 201,
  acceptStatus = 201,
  acceptErrorCode = "INVALID_INVITE",
  acceptErrorDetails,
  acceptDelayMs = 0,
  switchStatus = 200,
  previewStatus = 200,
  previewRole = "WAITER",
  previewBusinessName = "Cafe Mavi",
  previewNetworkError = false,
}: {
  loginStatus?: number;
  registerStatus?: number;
  acceptStatus?: number;
  acceptErrorCode?: string;
  acceptErrorDetails?: Record<string, unknown>;
  acceptDelayMs?: number;
  switchStatus?: number;
  previewStatus?: number;
  previewRole?: "CASHIER" | "WAITER";
  previewBusinessName?: string;
  previewNetworkError?: boolean;
} = {}) {
  const record = async (request: Request) => {
    calls.push({
      path: new URL(request.url).pathname,
      url: request.url,
      body: (await request.json().catch(() => ({}))) as Record<string, unknown>,
    });
  };
  server.use(
    http.post(`${API_BASE}/v1/staff-invites/preview`, async ({ request }) => {
      await record(request);
      if (previewNetworkError) return HttpResponse.error();
      if (previewStatus === 429) {
        return HttpResponse.json(
          { error: { code: "RATE_LIMITED", message: "raw marker" } },
          { status: 429 },
        );
      }
      if (previewStatus !== 200) {
        return HttpResponse.json(
          { error: { code: "INVALID_INVITE", message: "raw marker" } },
          { status: previewStatus },
        );
      }
      return HttpResponse.json({
        businessName: previewBusinessName,
        role: previewRole,
        expiresAt: PREVIEW_EXPIRES_AT,
      });
    }),
    http.post(`${API_BASE}/v1/auth/register`, async ({ request }) => {
      await record(request);
      return registerStatus === 201
        ? HttpResponse.json({ id: "user-1" }, { status: 201 })
        : HttpResponse.json(
            { error: { code: "REGISTRATION_REJECTED", message: "raw marker" } },
            { status: registerStatus },
          );
    }),
    http.post(`${API_BASE}/api/auth/login`, async ({ request }) => {
      await record(request);
      return loginStatus === 200
        ? HttpResponse.json({
            accessToken: "access-1",
            sessionId: "session-1",
            expiresIn: 900,
            activeBusinessId: null,
            businesses: [],
          })
        : HttpResponse.json(
            { error: { code: "INVALID_CREDENTIALS", message: "raw marker" } },
            { status: loginStatus },
          );
    }),
    http.post(`${API_BASE}/v1/staff-invites/accept`, async ({ request }) => {
      await record(request);
      if (acceptDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, acceptDelayMs));
      }
      if (acceptStatus !== 201) {
        return HttpResponse.json(
          {
            error: {
              code: acceptErrorCode,
              message: "raw marker",
              details: acceptErrorDetails,
            },
          },
          { status: acceptStatus },
        );
      }
      return HttpResponse.json(
        {
          businessId: TARGET_BUSINESS_ID,
          businessName: previewBusinessName,
          role: previewRole,
        },
        { status: 201 },
      );
    }),
    http.post(`${API_BASE}/api/auth/switch-business`, async ({ request }) => {
      await record(request);
      if (switchStatus !== 200) {
        return HttpResponse.json(
          { error: { code: "FORBIDDEN", message: "raw marker" } },
          { status: switchStatus },
        );
      }
      return HttpResponse.json({
        accessToken: "access-2",
        expiresIn: 900,
        activeBusinessId: TARGET_BUSINESS_ID,
      });
    }),
    http.get(`${API_BASE}/v1/auth/me`, () =>
      HttpResponse.json({
        userId: "user-1",
        userName: "Test User",
        userEmail: "me@example.test",
        userRole: null,
        businessId: null,
      }),
    ),
  );
}

function renderPage(locale: "en" | "tr" = "en") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "tr" ? trMessages : enMessages}
    >
      <QueryClientProvider client={createQueryClient()}>
        <InviteRedeemPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);
  server.listen();
});
beforeEach(() => {
  calls = [];
  session.clearSession({ broadcast: false });
});
afterEach(() => {
  cleanup();
  clearPendingInvite();
  server.resetHandlers();
  nav.push.mockClear();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

describe("code entry", () => {
  it("explains an empty and a malformed code", async () => {
    renderPage();
    click("Continue");
    expect(await screen.findByText("Enter your invite code.")).toBeTruthy();
    type("Invite code", "too-short");
    click("Continue");
    expect(await screen.findByText(/This is not an invite code/)).toBeTruthy();
  });

  it("opens the welcome with business and role for a pasted code", async () => {
    useBackend({ previewBusinessName: "Cafe Mavi", previewRole: "WAITER" });
    renderPage();
    type("Invite code", CODE);
    click("Continue");
    expect(
      await screen.findByText("Cafe Mavi invites you as Waiter"),
    ).toBeTruthy();
    expect(calls[0].path).toBe("/v1/staff-invites/preview");
    expect(calls[0].url).not.toContain(CODE);
    expect(calls[0].body).toEqual({ code: CODE });
  });

  it("accepts a scanned invite and refuses another QR code", async () => {
    useBackend({ previewBusinessName: "Cafe Mavi", previewRole: "WAITER" });
    renderPage();
    click("Scan QR code");
    scan.text = "https://cafe.example/qr-menu/1";
    click("fake scan");
    expect(
      await screen.findByText("This QR code is not a staff invite."),
    ).toBeTruthy();
    scan.text = `https://cafe.example/invite-redeem#code=${CODE}`;
    click("fake scan");
    expect(
      await screen.findByText("Cafe Mavi invites you as Waiter"),
    ).toBeTruthy();
  });
});

describe("invite preview", () => {
  beforeEach(() => setPendingInvite(CODE));

  it.each([
    {
      locale: "en" as const,
      role: "WAITER" as const,
      expected: "Cafe Mavi invites you as Waiter",
    },
    {
      locale: "en" as const,
      role: "CASHIER" as const,
      expected: "Cafe Mavi invites you as Cashier",
    },
    {
      locale: "tr" as const,
      role: "WAITER" as const,
      expected: "Cafe Mavi sizi Garson olarak davet ediyor",
    },
    {
      locale: "tr" as const,
      role: "CASHIER" as const,
      expected: "Cafe Mavi sizi Kasiyer olarak davet ediyor",
    },
  ])(
    "shows the business name and $role role in $locale",
    async ({ locale, role, expected }) => {
      useBackend({ previewBusinessName: "Cafe Mavi", previewRole: role });
      renderPage(locale);
      expect(await screen.findByText(expected)).toBeTruthy();
    },
  );

  it("wraps long business names cleanly at 320 px", async () => {
    const longName =
      "CafeVeryLongUnbrokenBusinessNameForSmallPhonesTestingAt320Pixels";
    useBackend({ previewBusinessName: longName, previewRole: "WAITER" });
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 320,
    });
    renderPage("en");
    const heading = await screen.findByText(
      `${longName} invites you as Waiter`,
    );
    const alert = heading.closest('[role="status"]');
    expect(alert?.className).toContain("break-words");
    expect(alert?.className).toContain("[overflow-wrap:anywhere]");
    expect(alert?.className).toContain("min-w-0");
  });

  it("shows unusable invites immediately and offers to enter another code", async () => {
    useBackend({ previewStatus: 400 });
    renderPage("en");
    expect(
      await screen.findByText(
        "This invite is not valid, has expired, or has already been used.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create account" })).toBeNull();
    click("Enter another code");
    expect(await screen.findByLabelText("Invite code")).toBeTruthy();
  });

  it("keeps the invite and offers a retry after a network error", async () => {
    useBackend({ previewNetworkError: true });
    renderPage("en");
    expect(
      await screen.findByText(
        "We could not load this invite right now. Your invite is still here.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(/Could not reach the server|network/i),
    ).toBeTruthy();

    useBackend({ previewBusinessName: "Cafe Mavi", previewRole: "CASHIER" });
    click("Try again");
    expect(
      await screen.findByText("Cafe Mavi invites you as Cashier"),
    ).toBeTruthy();
  });

  it("keeps the invite and offers a retry after a 429 rate limit", async () => {
    useBackend({ previewStatus: 429 });
    renderPage("en");
    expect(
      await screen.findByText(
        "We could not load this invite right now. Your invite is still here.",
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Too many/i)).toBeTruthy();
    expect(screen.queryByText(/raw marker/)).toBeNull();

    useBackend({ previewBusinessName: "Cafe Mavi", previewRole: "WAITER" });
    click("Try again");
    expect(
      await screen.findByText("Cafe Mavi invites you as Waiter"),
    ).toBeTruthy();
  });
});

describe("answering an invite (accept flow)", () => {
  beforeEach(() => setPendingInvite(CODE));

  it("keeps the invite while switching between register and login", async () => {
    useBackend();
    renderPage();
    await screen.findByText("Cafe Mavi invites you as Waiter");
    click("Create account");
    expect(screen.getByLabelText("Full name")).toBeTruthy();
    click("I have an account, sign in");
    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(screen.getByText("Cafe Mavi invites you as Waiter")).toBeTruthy();
  });

  it("new account: registers, signs in, shows Join business, accepts, and switches to dashboard", async () => {
    useBackend();
    renderPage();
    await screen.findByText("Cafe Mavi invites you as Waiter");
    click("Create account");
    type("Full name", "New Waiter");
    type("Email", "new@example.test");
    type("Password", "Password123!");
    click("Create account");
    await screen.findByText(/me@example.test/);
    expect(calls.map((c) => c.path)).toEqual([
      "/v1/staff-invites/preview",
      "/v1/auth/register",
      "/api/auth/login",
    ]);
    click("Join business");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/dashboard"));
    expect(calls.map((c) => c.path)).toEqual([
      "/v1/staff-invites/preview",
      "/v1/auth/register",
      "/api/auth/login",
      "/v1/staff-invites/accept",
      "/api/auth/switch-business",
    ]);
    expect(calls[3].body).toEqual({ code: CODE });
    expect(calls[4].body).toEqual({ businessId: TARGET_BUSINESS_ID });
  });

  it("existing account: signs in, then accepts without entering the password again", async () => {
    useBackend();
    renderPage();
    await screen.findByText("Cafe Mavi invites you as Waiter");
    click("Sign in");
    type("Email", "me@example.test");
    type("Password", "correct-password");
    click("Sign in");
    await screen.findByText(/me@example.test/);
    expect(screen.queryByLabelText("Password")).toBeNull();
    click("Join business");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/dashboard"));
    expect(calls.map((c) => c.path)).toEqual([
      "/v1/staff-invites/preview",
      "/api/auth/login",
      "/v1/staff-invites/accept",
      "/api/auth/switch-business",
    ]);
  });

  it("already signed in: opens workspace chooser when switch fails after accept", async () => {
    useBackend({ switchStatus: 403 });
    act(() => session.adoptTokens({ accessToken: "access-1", expiresIn: 900 }));
    renderPage();
    await screen.findByText(/me@example.test/);
    click("Join business");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/signed-in"));
  });

  it("sends only one accept request on a double tap", async () => {
    useBackend({ acceptDelayMs: 50 });
    act(() => session.adoptTokens({ accessToken: "access-1", expiresIn: 900 }));
    renderPage();
    const button = await screen.findByRole("button", { name: "Join business" });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/dashboard"));
    expect(
      calls.filter((c) => c.path === "/v1/staff-invites/accept"),
    ).toHaveLength(1);
  });

  it("handles ALREADY_MEMBER and offers to open that business", async () => {
    useBackend({
      acceptStatus: 409,
      acceptErrorCode: "ALREADY_MEMBER",
      acceptErrorDetails: { businessId: TARGET_BUSINESS_ID },
    });
    act(() => session.adoptTokens({ accessToken: "access-1", expiresIn: 900 }));
    renderPage();
    await screen.findByText(/me@example.test/);
    click("Join business");
    expect(
      await screen.findByText("You are already a member of this business."),
    ).toBeTruthy();
    click("Open business");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/dashboard"));
    expect(calls[calls.length - 1]).toMatchObject({
      path: "/api/auth/switch-business",
      body: { businessId: TARGET_BUSINESS_ID },
    });
  });

  it("handles MEMBERSHIP_INACTIVE by asking the owner to reactivate", async () => {
    useBackend({
      acceptStatus: 409,
      acceptErrorCode: "MEMBERSHIP_INACTIVE",
    });
    act(() => session.adoptTokens({ accessToken: "access-1", expiresIn: 900 }));
    renderPage();
    await screen.findByText(/me@example.test/);
    click("Join business");
    expect(
      await screen.findByText(/Your membership in this business is inactive/),
    ).toBeTruthy();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("survives a reload after registration and declines cleanly", async () => {
    useBackend();
    act(() => session.adoptTokens({ accessToken: "access-1", expiresIn: 900 }));
    renderPage();
    await screen.findByText(/me@example.test/);
    // Simulate reload while signed in: unmount and remount with pending invite still stored.
    cleanup();
    renderPage();
    await screen.findByText(/me@example.test/);
    click("Decline");
    expect(nav.push).toHaveBeenCalledWith("/signed-in");
    cleanup();
    renderPage();
    expect(screen.getByLabelText("Invite code")).toBeTruthy();
  });
});
