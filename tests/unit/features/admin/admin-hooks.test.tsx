// @vitest-environment jsdom
/*
 * Admin feature hook tests (Web PLAN 9.1). The login hook is driven
 * with an injected client (no network) and asserts that the access
 * token is adopted into the injected admin session manager, the
 * request path is the same-origin admin login handler
 * (`/api/admin/auth/login`), and a rejected login adopts nothing.
 * The me hook runs against a stubbed fetch at the backend origin.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient, type ApiClient } from "@/lib/api/client";
import { SessionManager } from "@/lib/session/session";
import { useAdminLogin } from "@/features/admin/hooks/use-admin-login";
import { useAdminLogout } from "@/features/admin/hooks/use-admin-logout";
import { useAdminMe } from "@/features/admin/hooks/use-admin-me";
import { createQueryClient } from "@/lib/query/create-query-client";

const adminLoginResponse = {
  accessToken: "admin-access-1",
  sessionId: "session-1",
  expiresIn: 900,
  adminId: "admin-1",
  adminName: "Ada Yilmaz",
  adminEmail: "admin@pos.example",
};

const adminMeResponse = {
  adminId: "admin-1",
  adminName: "Ada Yilmaz",
  adminEmail: "admin@pos.example",
  activeSessionId: "session-1",
};

function makeManager(): SessionManager {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
  });
}

function wrapper({ children }: { children: ReactNode }) {
  const client = createQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useAdminLogin", () => {
  it("posts to the admin login handler and adopts the access token", async () => {
    const manager = makeManager();
    const post = vi.fn(async () => adminLoginResponse);
    const fakeClient = { post } as unknown as ApiClient;
    const { result } = renderHook(
      () => useAdminLogin({ client: fakeClient, manager }),
      { wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({
        email: "admin@pos.example",
        password: "correct-password",
      });
    });

    expect(post).toHaveBeenCalledWith(
      "/api/admin/auth/login",
      { email: "admin@pos.example", password: "correct-password" },
      { withAuth: false },
    );
    expect(manager.getAccessToken()).toBe("admin-access-1");
  });

  it("adopts nothing when the backend rejects the credentials", async () => {
    const manager = makeManager();
    const post = vi.fn(async () => {
      throw new ApiError({
        status: 401,
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    });
    const fakeClient = { post } as unknown as ApiClient;
    const { result } = renderHook(
      () => useAdminLogin({ client: fakeClient, manager }),
      { wrapper },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          email: "admin@pos.example",
          password: "wrong-password",
        }),
      ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
    });

    expect(manager.getAccessToken()).toBeNull();
  });
});

describe("useAdminLogout", () => {
  it("signs out through the manager", async () => {
    const logoutFn = vi.fn(async () => undefined);
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      logoutFn,
    });
    const { result } = renderHook(() => useAdminLogout({ manager }), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(logoutFn).toHaveBeenCalledTimes(1);
  });
});

describe("useAdminMe", () => {
  it("fetches the admin me endpoint at the backend origin", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(adminMeResponse), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn: fetchMock,
    });
    const { result } = renderHook(() => useAdminMe({ client }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/v1/admin/auth/me",
      expect.objectContaining({ method: "GET" }),
    );
    expect(result.current.data).toEqual(adminMeResponse);
  });
});
