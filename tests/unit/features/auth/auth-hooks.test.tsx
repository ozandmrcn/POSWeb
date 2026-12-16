// @vitest-environment jsdom
/*
 * Auth hook tests (Web PLAN 3.1b/3.3). Rendered with Testing Library +
 * MSW at the fake backend/same-origin handlers in tests/unit/api, so the
 * hooks run their real fetch and error paths. Login is asserted against
 * the same-origin handler contract (no refreshToken in the body, access
 * token adopted into the in-memory session); register pins the
 * token-less 201 and the 409 code; logout pins session clearing; `me`
 * pins the refresh-and-replay-once behavior on a 401.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { authKeys } from "@/features/auth/keys";
import { useLogin } from "@/features/auth/hooks/use-login";
import { useLogout } from "@/features/auth/hooks/use-logout";
import { useMe } from "@/features/auth/hooks/use-me";
import { useRegister } from "@/features/auth/hooks/use-register";
import { useChangePassword } from "@/features/auth/hooks/use-change-password";
import { useForgotPassword } from "@/features/auth/hooks/use-forgot-password";
import { useResetPassword } from "@/features/auth/hooks/use-reset-password";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function makeManager(
  overrides: {
    refreshToken?: string | null;
    onLogout?: () => void;
  } = {},
) {
  let refreshCalls = 0;
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => {
      refreshCalls += 1;
      return overrides.refreshToken === null
        ? null
        : { accessToken: "fresh-access", expiresIn: 900 };
    },
    logoutFn: async () => {
      overrides.onLogout?.();
    },
  });
  return { manager, refreshCalls: () => refreshCalls };
}

function wrapper({ children }: { children: ReactNode }) {
  const client = createQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function backendClient(): ApiClient {
  return createApiClient({ baseUrl: API_BASE });
}

describe("authKeys", () => {
  it("carries the business slot in every key", () => {
    expect(authKeys.me("business-1")).toEqual([
      "business",
      "business-1",
      "auth",
      "me",
    ]);
    expect(authKeys.me(null)).toEqual(["business", null, "auth", "me"]);
    expect(authKeys.login(null)).toEqual(["business", null, "auth", "login"]);
  });
});

describe("useLogin", () => {
  it("adopts the access token and never exposes a refresh token", async () => {
    const { manager } = makeManager();
    const { result } = renderHook(
      () => useLogin({ client: backendClient(), manager }),
      { wrapper },
    );

    let body: unknown;
    await act(async () => {
      body = await result.current.mutateAsync({
        email: "owner@example.test",
        password: "correct-password",
      });
    });

    expect(body).toMatchObject({ accessToken: "access-1", expiresIn: 900 });
    expect(body).not.toHaveProperty("refreshToken");
    expect(manager.getAccessToken()).toBe("access-1");
  });

  it("rejects a wrong password with the stable 401 code and no token", async () => {
    const { manager } = makeManager();
    const { result } = renderHook(
      () => useLogin({ client: backendClient(), manager }),
      { wrapper },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          email: "owner@example.test",
          password: "wrong-password",
        }),
      ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
    });
    expect(manager.getAccessToken()).toBeNull();
  });

  it("surfaces Retry-After seconds on a 429", async () => {
    const { manager } = makeManager();
    const { result } = renderHook(
      () => useLogin({ client: backendClient(), manager }),
      { wrapper },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          email: "ratelimited@example.test",
          password: "correct-password",
        }),
      ).rejects.toMatchObject({
        status: 429,
        code: "RATE_LIMITED",
        retryAfterSeconds: 30,
      });
    });
  });
});

describe("useRegister", () => {
  it("returns the token-less registered user", async () => {
    const { result } = renderHook(
      () => useRegister({ client: backendClient() }),
      {
        wrapper,
      },
    );

    let body: unknown;
    await act(async () => {
      body = await result.current.mutateAsync({
        name: "Test Owner",
        email: "owner@example.test",
        password: "correct-password",
      });
    });

    expect(body).toEqual({
      user: { id: "user-1", name: "Test Owner", email: "owner@example.test" },
    });
  });

  it("rejects a taken email with the stable 409 code", async () => {
    const { result } = renderHook(
      () => useRegister({ client: backendClient() }),
      {
        wrapper,
      },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          name: "Test Owner",
          email: "taken@example.test",
          password: "correct-password",
        }),
      ).rejects.toMatchObject({ status: 409, code: "REGISTRATION_REJECTED" });
    });
  });
});

describe("password hooks", () => {
  it("keeps forgot-password responses generic", async () => {
    const { result } = renderHook(
      () => useForgotPassword({ client: backendClient() }),
      { wrapper },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ email: "unknown@example.test" }),
      ).resolves.toEqual({
        message:
          "If an account matches this email address, a password reset code has been sent.",
      });
    });
  });

  it("accepts a valid reset code and rejects an invalid one", async () => {
    const { result } = renderHook(
      () => useResetPassword({ client: backendClient() }),
      { wrapper },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          email: "owner@example.test",
          code: "123456",
          newPassword: "new-correct-password",
        }),
      ).resolves.toEqual({ success: true });
      await expect(
        result.current.mutateAsync({
          email: "owner@example.test",
          code: "000000",
          newPassword: "new-correct-password",
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: "INVALID_PASSWORD_RESET",
      });
    });
  });

  it("changes the password through the authenticated client", async () => {
    const { manager } = makeManager();
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const client = createApiClient({
      baseUrl: API_BASE,
      getAccessToken: () => manager.getAccessToken(),
    });
    const { result } = renderHook(
      () => useChangePassword({ client, manager }),
      { wrapper },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          currentPassword: "current-password",
          newPassword: "new-correct-password",
        }),
      ).resolves.toBeUndefined();
    });
  });
});

describe("useLogout", () => {
  it("clears the in-memory session through the manager", async () => {
    let logoutCalls = 0;
    const { manager } = makeManager({
      onLogout: () => {
        logoutCalls += 1;
      },
    });
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const { result } = renderHook(() => useLogout({ manager }), { wrapper });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(logoutCalls).toBe(1);
    expect(manager.getAccessToken()).toBeNull();
  });
});

describe("useMe", () => {
  it("refreshes once and replays me after a 401", async () => {
    const { manager, refreshCalls } = makeManager();
    let meCalls = 0;
    server.use(
      http.get(`${API_BASE}/v1/auth/me`, ({ request }) => {
        meCalls += 1;
        if (!request.headers.get("Authorization")) {
          return HttpResponse.json(
            {
              error: {
                code: "AUTHENTICATION_REQUIRED",
                message: "Authentication is required.",
              },
            },
            { status: 401 },
          );
        }
        return HttpResponse.json({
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
        });
      }),
    );
    const client = createApiClient({
      baseUrl: API_BASE,
      getAccessToken: () => manager.getAccessToken(),
    });
    const { result } = renderHook(() => useMe({ client, manager }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.userEmail).toBe("owner@example.test");
    expect(refreshCalls()).toBe(1);
    expect(meCalls).toBe(2);
  });
});
