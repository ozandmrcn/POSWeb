// @vitest-environment jsdom
/*
 * Invite page: code entry (typed or scanned), the welcome choice, joining with
 * an existing account signed out and signed in, errors, and declining.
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
    sameOriginAuthClient: client,
  };
});

const API_BASE = "http://localhost:3000";
const CODE = "Abc_123-defghijklmnopqrs";

/** Requests in the order the backend received them. */
let calls: { path: string; body: Record<string, unknown> }[] = [];

function useBackend({
  loginStatus = 200,
  redeemStatus = 201,
}: { loginStatus?: number; redeemStatus?: number } = {}) {
  const record = async (request: Request) => {
    calls.push({
      path: new URL(request.url).pathname,
      body: (await request.json()) as Record<string, unknown>,
    });
  };
  server.use(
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
    http.post(`${API_BASE}/v1/staff-invites/redeem`, async ({ request }) => {
      await record(request);
      return redeemStatus === 201
        ? HttpResponse.json({ id: "staff-1" }, { status: 201 })
        : HttpResponse.json(
            { error: { code: "INVALID_INVITE", message: "raw marker" } },
            { status: redeemStatus },
          );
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

function renderPage() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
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

  it("opens the welcome for a pasted code", async () => {
    renderPage();
    type("Invite code", CODE);
    click("Continue");
    expect(
      await screen.findByText("You are invited to join a business"),
    ).toBeTruthy();
  });

  it("accepts a scanned invite and refuses another QR code", async () => {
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
      await screen.findByText("You are invited to join a business"),
    ).toBeTruthy();
  });
});

describe("answering an invite", () => {
  beforeEach(() => setPendingInvite(CODE));

  it("keeps the invite while switching between the two paths", () => {
    renderPage();
    click("Create account");
    expect(screen.getByLabelText("Full name")).toBeTruthy();
    click("I have an account, sign in");
    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(screen.getByText("You are invited to join a business")).toBeTruthy();
  });

  it("signs in before it redeems, then shows the workspaces", async () => {
    useBackend();
    renderPage();
    click("Sign in");
    type("Email", "me@example.test");
    type("Password", "correct-password");
    click("Sign in and join");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/signed-in"));
    expect(calls.map((call) => call.path)).toEqual([
      "/api/auth/login",
      "/v1/staff-invites/redeem",
    ]);
    expect(calls[1].body).toMatchObject({
      code: CODE,
      email: "me@example.test",
    });
  });

  it("never redeems when the sign-in fails, so no account is created", async () => {
    useBackend({ loginStatus: 401 });
    renderPage();
    click("Sign in");
    type("Email", "typo@example.test");
    type("Password", "correct-password");
    click("Sign in and join");
    expect(
      await screen.findByText("Email or password is incorrect."),
    ).toBeTruthy();
    expect(calls.map((call) => call.path)).toEqual(["/api/auth/login"]);
    expect(screen.queryByText(/raw marker/)).toBeNull();
  });

  it("asks a signed-in person only for the password", async () => {
    useBackend();
    act(() => session.adoptTokens({ accessToken: "access-1", expiresIn: 900 }));
    renderPage();
    expect(await screen.findByText(/me@example.test/)).toBeTruthy();
    expect(screen.queryByLabelText("Email")).toBeNull();
    type("Password", "correct-password");
    click("Join business");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/signed-in"));
    expect(calls.map((call) => call.path)).toEqual([
      "/v1/staff-invites/redeem",
    ]);
    expect(calls[0].body).toMatchObject({ email: "me@example.test" });
  });

  it("explains an unusable invite and keeps it on screen", async () => {
    useBackend({ redeemStatus: 400 });
    act(() => session.adoptTokens({ accessToken: "access-1", expiresIn: 900 }));
    renderPage();
    await screen.findByText(/me@example.test/);
    type("Password", "correct-password");
    click("Join business");
    expect(
      await screen.findByText(/The invite could not be used/),
    ).toBeTruthy();
    expect(screen.getByText("You are invited to join a business")).toBeTruthy();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("declines: forgets the invite and leaves the page", () => {
    renderPage();
    click("Decline");
    expect(nav.push).toHaveBeenCalledWith("/");
    cleanup();
    renderPage();
    expect(screen.getByLabelText("Invite code")).toBeTruthy();
  });
});
