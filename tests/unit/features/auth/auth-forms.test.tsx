// @vitest-environment jsdom
/*
 * Auth form component tests (Web PLAN 3.3): rendered forms against MSW
 * (backend register + same-origin login handlers), in both locales for
 * validation, with fireEvent driving real react-hook-form + zod
 * validation. The navigation module is mocked to a spy router, and the
 * same-origin auth client is remocked onto the MSW origin (relative URLs
 * cannot run under Node fetch; the pinned same-origin behavior itself is
 * covered by auth-hooks.test.tsx). Error cases pin the generic texts and
 * assert raw backend strings never reach the DOM.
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
import { LoginForm } from "@/features/auth/components/login-form";
import { RegisterForm } from "@/features/auth/components/register-form";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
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
    createSameOriginAuthenticatedClient: () => client,
    sameOriginAuthClient: client,
  };
});

const API_BASE = "http://localhost:3000";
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

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("LoginForm validation", () => {
  it("shows translated validation messages for empty fields (en)", async () => {
    renderForm(<LoginForm />);
    fireEvent.submit(
      screen.getByRole("button", { name: "Sign in" }).closest("form")!,
    );

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeTruthy();
    expect(
      screen.getByText("Password must be at least 8 characters."),
    ).toBeTruthy();
  });

  it("shows translated validation messages (tr)", async () => {
    renderForm(<LoginForm />, "tr");
    await fill(screen.getByLabelText("E-posta"), "owner@example.test");
    await fill(screen.getByLabelText("Parola"), "kısa");
    fireEvent.submit(
      screen.getByRole("button", { name: "Giriş yap" }).closest("form")!,
    );

    expect(
      await screen.findByText("Parola en az 8 karakter olmalıdır."),
    ).toBeTruthy();
  });
});

describe("LoginForm errors", () => {
  it.each([
    [
      "wrong password -> generic credentials message, raw text hidden",
      "wrong-password",
      "Email or password is incorrect.",
      "Invalid email or password.",
    ],
  ])("%s", async (_name, password, expected, rawHidden) => {
    renderForm(<LoginForm />);
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), password);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText(expected)).toBeTruthy();
    expect(screen.queryByText(new RegExp(rawHidden))).toBeNull();
  });

  it("shows the 429 message with Retry-After seconds", async () => {
    renderForm(<LoginForm />);
    await fill(screen.getByLabelText("Email"), "ratelimited@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText(
        "Too many attempts. Please try again in 30 seconds.",
      ),
    ).toBeTruthy();
  });

  it("shows a generic server message on 5xx and hides the raw detail", async () => {
    server.use(
      http.post(`${API_BASE}/api/auth/login`, () =>
        HttpResponse.json(
          { error: { code: "INTERNAL_ERROR", message: "db exploded marker" } },
          { status: 500 },
        ),
      ),
    );
    renderForm(<LoginForm />);
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText(
        "Something went wrong on our side. Please try again.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/db exploded marker/)).toBeNull();
  });

  it("shows the network message when the request never lands", async () => {
    server.use(
      http.post(`${API_BASE}/api/auth/login`, () => HttpResponse.error()),
    );
    renderForm(<LoginForm />);
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText(/Could not reach the server/)).toBeTruthy();
  });
});

describe("LoginForm password visibility and pending state", () => {
  it("toggles password visibility with an accessible name", async () => {
    renderForm(<LoginForm />);
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password.type).toBe("password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password.type).toBe("password");
  });

  it("disables the form while submitting and never submits twice", async () => {
    let loginCalls = 0;
    server.use(
      http.post(`${API_BASE}/api/auth/login`, async () => {
        loginCalls += 1;
        await delay(250);
        return HttpResponse.json({
          accessToken: "access-1",
          sessionId: "session-1",
          expiresIn: 900,
          activeBusinessId: null,
          businesses: [],
        });
      }),
      http.get(`${API_BASE}/v1/auth/me`, () =>
        HttpResponse.json({
          userId: "user-1",
          userName: "Test Owner",
          userEmail: "owner@example.test",
          userRole: null,
          businessId: null,
          businessName: null,
          businessStatus: null,
          accessEndsAt: null,
          activeSessionId: "session-1",
          avatarUrl: null,
          defaultAvatarId: null,
        }),
      ),
    );
    renderForm(<LoginForm />);
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    const form = screen
      .getByRole("button", { name: "Sign in" })
      .closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Signing in…",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true),
    );
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/signed-in"));
    expect(loginCalls).toBe(1);
    expect(nav.push).toHaveBeenCalledTimes(1);
  });
});

describe("RegisterForm", () => {
  it("shows translated name validation in English", async () => {
    renderForm(<RegisterForm />);
    await fill(screen.getByLabelText("Full name"), "A");
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("Name must be at least 2 characters."),
    ).toBeTruthy();
  });

  it("shows the generic non-revealing message on a 409", async () => {
    renderForm(<RegisterForm />);
    await fill(screen.getByLabelText("Full name"), "Test Owner");
    await fill(screen.getByLabelText("Email"), "taken@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText(
        "Registration could not be completed. Please try again.",
      ),
    ).toBeTruthy();
    expect(session.getAccessToken()).toBeNull();
  });

  it("registers, auto-logs in with the same credentials and navigates (D12)", async () => {
    let registerCalls = 0;
    let loginCalls = 0;
    let loginPassword: unknown;
    server.use(
      http.post(`${API_BASE}/v1/auth/register`, async ({ request }) => {
        registerCalls += 1;
        const body = (await request.json()) as { email: string };
        return HttpResponse.json(
          { user: { id: "user-1", name: "Test Owner", email: body.email } },
          { status: 201 },
        );
      }),
      http.post(`${API_BASE}/api/auth/login`, async ({ request }) => {
        loginCalls += 1;
        const body = (await request.json()) as { password: string };
        loginPassword = body.password;
        return HttpResponse.json({
          accessToken: "access-1",
          sessionId: "session-1",
          expiresIn: 900,
          activeBusinessId: null,
          businesses: [],
        });
      }),
    );
    renderForm(<RegisterForm />);
    await fill(screen.getByLabelText("Full name"), "Test Owner");
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "correct-password");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/signed-in"));
    expect(registerCalls).toBe(1);
    expect(loginCalls).toBe(1);
    expect(loginPassword).toBe("correct-password");
    expect(session.getAccessToken()).toBe("access-1");
  });

  it("sends the user to login with the account-created notice when auto-login fails", async () => {
    renderForm(<RegisterForm />);
    await fill(screen.getByLabelText("Full name"), "Test Owner");
    await fill(screen.getByLabelText("Email"), "owner@example.test");
    await fill(screen.getByLabelText("Password"), "wrong-password");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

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

describe("SignOutButton", () => {
  it("clears the session and returns to the locale home", async () => {
    session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    renderForm(<SignOutButton />);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/"));
    expect(session.getAccessToken()).toBeNull();
  });
});
