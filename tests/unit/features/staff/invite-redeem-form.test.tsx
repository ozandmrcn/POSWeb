// @vitest-environment jsdom
/*
 * Invite redemption form tests (Web PLAN 7.2).
 * Renders the form against MSW (backend redeem endpoint) in both locales
 * for validation and error behavior. The navigation module is mocked to a
 * spy router, and the same-origin auth client is remocked onto the MSW
 * origin so `/api/auth/login` runs through MSW. Error cases assert generic
 * translated messages only — raw backend strings never reach the DOM.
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
import { readFileSync } from "node:fs";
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
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { InviteRedeemForm } from "@/features/staff/components/invite-redeem-form";
import { server } from "../../api/server";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    useRouter: () => nav,
    Link: ({
      href,
      children,
      ...props
    }: {
      href: string | { pathname: string };
      children: ReactNode;
      [key: string]: unknown;
    }) =>
      React.createElement(
        "a",
        { href: typeof href === "string" ? href : href.pathname, ...props },
        children,
      ),
  };
});

vi.mock("@/features/auth/hooks/auth-client", async () => {
  const { createApiClient } = await import("@/lib/api/client");
  const client = createApiClient({ baseUrl: "http://localhost:3000" });
  return {
    createSameOriginAuthClient: () => client,
    sameOriginAuthClient: client,
  };
});

const API_BASE = "http://localhost:3000";
const CODE = "invite-code-abcdefghijkl";
const enMessages = JSON.parse(
  readFileSync("messages/en.json", "utf8"),
) as never;
const trMessages = JSON.parse(
  readFileSync("messages/tr.json", "utf8"),
) as never;

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);
  server.listen();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  nav.push.mockClear();
  nav.replace.mockClear();
  session.clearSession({ broadcast: false });
});

afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function renderForm(node: ReactNode, locale: "en" | "tr" = "en") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <QueryClientProvider client={createQueryClient()}>
        {node}
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

async function fill(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

describe("InviteRedeemForm validation (en)", () => {
  it("shows translated validation messages for empty fields", async () => {
    renderForm(<InviteRedeemForm code={CODE} />);
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Create account and join" })
        .closest("form")!,
    );

    expect(
      await screen.findByText("Name must be at least 2 characters."),
    ).toBeTruthy();
  });
});

describe("InviteRedeemForm validation (tr)", () => {
  it("shows translated validation messages", async () => {
    renderForm(<InviteRedeemForm code={CODE} />, "tr");
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Kayıt ol ve katıl" })
        .closest("form")!,
    );

    expect(
      await screen.findByText("Ad en az 2 karakter olmalıdır."),
    ).toBeTruthy();
  });
});

describe("InviteRedeemForm errors", () => {
  it("shows a generic error on redeem failure and hides raw backend text (en)", async () => {
    server.use(
      http.post(`${API_BASE}/v1/staff-invites/redeem`, () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "raw error detail marker",
            },
          },
          { status: 400 },
        ),
      ),
    );
    renderForm(<InviteRedeemForm code={CODE} />);
    await fill(screen.getByLabelText("Full name"), "Test Owner");
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(
      screen.getByRole("button", { name: "Create account and join" }),
    );

    expect(
      await screen.findByText("Failed to redeem invite. Please try again."),
    ).toBeTruthy();
    expect(screen.queryByText(/raw error detail marker/)).toBeNull();
  });

  it("shows a generic error on redeem failure (tr)", async () => {
    server.use(
      http.post(`${API_BASE}/v1/staff-invites/redeem`, () =>
        HttpResponse.json(
          { error: { code: "INTERNAL_ERROR", message: "raw detail marker" } },
          { status: 500 },
        ),
      ),
    );
    renderForm(<InviteRedeemForm code={CODE} />, "tr");
    await fill(screen.getByLabelText("Ad Soyad"), "Test Owner");
    await fill(screen.getByLabelText("E-posta"), "owner@example.test");
    await fill(screen.getByLabelText("Parola"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Kayıt ol ve katıl" }));

    expect(
      await screen.findByText("Davet başarısız oldu. Lütfen tekrar deneyin."),
    ).toBeTruthy();
    expect(screen.queryByText(/raw detail marker/)).toBeNull();
  });
});

describe("InviteRedeemForm success flow (en)", () => {
  it("redeems invite, auto-logs in and navigates to /signed-in", async () => {
    let redeemCalls = 0;
    let redeemBody: unknown = null;
    let loginCalls = 0;
    server.use(
      http.post(`${API_BASE}/v1/staff-invites/redeem`, async ({ request }) => {
        redeemCalls += 1;
        redeemBody = await request.json();
        return HttpResponse.json(
          {
            id: "staff-2",
            name: "Test Owner",
            email: "owner@example.test",
            role: "WAITER",
            isActive: true,
          },
          { status: 201 },
        );
      }),
      http.post(`${API_BASE}/api/auth/login`, async () => {
        loginCalls += 1;
        return HttpResponse.json({
          accessToken: "access-1",
          sessionId: "session-1",
          expiresIn: 900,
          activeBusinessId: null,
          businesses: [],
        });
      }),
    );
    renderForm(<InviteRedeemForm code={CODE} />);
    await fill(screen.getByLabelText("Full name"), "Test Owner");
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(
      screen.getByRole("button", { name: "Create account and join" }),
    );

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/signed-in"));
    expect(redeemCalls).toBe(1);
    expect(redeemBody).toMatchObject({
      code: CODE,
      email: "owner@example.test",
    });
    expect(loginCalls).toBe(1);
    expect(session.getAccessToken()).toBe("access-1");
  });

  it("sends the user to login with account-created notice when auto-login fails", async () => {
    server.use(
      http.post(`${API_BASE}/v1/staff-invites/redeem`, async () => {
        return HttpResponse.json(
          {
            id: "staff-2",
            name: "Test Owner",
            email: "owner@example.test",
            role: "WAITER",
            isActive: true,
          },
          { status: 201 },
        );
      }),
      http.post(`${API_BASE}/api/auth/login`, () =>
        HttpResponse.json(
          { error: { code: "INVALID_CREDENTIALS", message: "bad" } },
          { status: 401 },
        ),
      ),
    );
    renderForm(<InviteRedeemForm code={CODE} />);
    await fill(screen.getByLabelText("Full name"), "Test Owner");
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(
      screen.getByRole("button", { name: "Create account and join" }),
    );

    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith(
        expect.objectContaining({
          pathname: "/login",
          query: { notice: "account-created" },
        }),
      ),
    );
    expect(session.getAccessToken()).toBeNull();
  });
});
