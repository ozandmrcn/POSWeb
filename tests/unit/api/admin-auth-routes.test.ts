/*
 * Route handler tests for the ADMIN auth cookie layer (Web PLAN 9.1).
 * Handlers are invoked directly with NextRequest objects and a stubbed
 * global fetch standing in for the backend, mirroring
 * tests/unit/api/auth-routes.test.ts. These tests are the guards for
 * the admin cookie contract: the admin refresh token lives in
 * `pos_admin_refresh_token` with `Path=/api/admin/auth`, the backend
 * endpoints are `/v1/admin/auth/*`, and the user cookie is never
 * accepted by the admin handlers (and vice versa).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as adminLogin } from "@/app/api/admin/auth/login/route";
import { POST as adminRefresh } from "@/app/api/admin/auth/refresh/route";
import { POST as adminLogout } from "@/app/api/admin/auth/logout/route";

interface CapturedCall {
  url: string;
  init: RequestInit;
}

function adminTokensBody(refreshToken: string) {
  return {
    accessToken: "admin-access-1",
    refreshToken,
    sessionId: "session-1",
    expiresIn: 900,
    adminId: "admin-1",
    adminName: "Ada Yilmaz",
    adminEmail: "admin@pos.example",
  };
}

function stubBackend(
  respond: (call: CapturedCall) => Promise<Response> | Response,
): CapturedCall[] {
  const calls: CapturedCall[] = [];
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const call: CapturedCall = { url: String(input), init: init ?? {} };
      calls.push(call);
      return respond(call);
    },
  );
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3000");
  return calls;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function authRequest(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): NextRequest {
  return new NextRequest(`http://localhost:3001${path}`, {
    method: "POST",
    headers: {
      origin: "http://localhost:3001",
      host: "localhost:3001",
      "content-type": "application/json",
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("admin login handler", () => {
  it("stores the refresh token in the admin cookie and strips it from the body", async () => {
    const calls = stubBackend(() =>
      jsonResponse(adminTokensBody("secret-admin-refresh")),
    );

    const response = await adminLogin(
      authRequest("/api/admin/auth/login", {
        email: "admin@pos.example",
        password: "correct horse battery",
      }),
    );
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).not.toContain("refreshToken");
    expect(text).not.toContain("secret-admin-refresh");
    expect(JSON.parse(text)).toMatchObject({
      accessToken: "admin-access-1",
      adminEmail: "admin@pos.example",
    });
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("pos_admin_refresh_token=secret-admin-refresh");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Path=/api/admin/auth");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).toContain("Max-Age=2592000");
    // Cross-token isolation: the admin cookie must not carry the user
    // cookie, so a user refresh token can never rotate an admin session.
    expect(setCookie).not.toContain("pos_user_refresh_token");
    expect(calls[0]?.url).toBe("http://localhost:3000/v1/admin/auth/login");
  });

  it("passes backend errors through without setting a cookie", async () => {
    stubBackend(() =>
      jsonResponse(
        { error: { code: "INVALID_CREDENTIALS", message: "Nope" } },
        401,
      ),
    );

    const response = await adminLogin(
      authRequest("/api/admin/auth/login", {
        email: "admin@pos.example",
        password: "wrong-password",
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: { code: "INVALID_CREDENTIALS", message: "Nope" },
    });
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("admin refresh handler", () => {
  it("rotates the admin session using only the admin cookie", async () => {
    const calls = stubBackend(() =>
      jsonResponse(adminTokensBody("rotated-admin-refresh")),
    );

    const response = await adminRefresh(
      authRequest("/api/admin/auth/refresh", undefined, {
        cookie: "pos_admin_refresh_token=old-admin-refresh",
      }),
    );
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).not.toContain("rotated-admin-refresh");
    expect(response.headers.get("set-cookie")).toContain(
      "pos_admin_refresh_token=rotated-admin-refresh",
    );
    expect(calls[0]?.url).toBe("http://localhost:3000/v1/admin/auth/refresh");
    expect(calls[0]?.init.body).toBe(
      JSON.stringify({ refreshToken: "old-admin-refresh" }),
    );
  });

  it("ignores the user refresh cookie: no backend call, cookie cleared", async () => {
    const calls = stubBackend(() => jsonResponse(adminTokensBody("unused")));

    const response = await adminRefresh(
      authRequest("/api/admin/auth/refresh", undefined, {
        cookie: "pos_user_refresh_token=user-refresh",
      }),
    );

    expect(response.status).toBe(401);
    expect(calls).toHaveLength(0);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("pos_admin_refresh_token=");
    expect(setCookie).toContain("Max-Age=0");
  });

  it("clears the admin cookie on backend 401", async () => {
    stubBackend(() =>
      jsonResponse(
        { error: { code: "INVALID_REFRESH_TOKEN", message: "Revoked" } },
        401,
      ),
    );

    const response = await adminRefresh(
      authRequest("/api/admin/auth/refresh", undefined, {
        cookie: "pos_admin_refresh_token=old-admin-refresh",
      }),
    );

    expect(response.status).toBe(401);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("pos_admin_refresh_token=");
    expect(setCookie).toContain("Max-Age=0");
  });
});

describe("admin logout handler", () => {
  it("revokes the admin session and clears the admin cookie", async () => {
    const calls = stubBackend(() => new Response(null, { status: 204 }));

    const response = await adminLogout(
      authRequest("/api/admin/auth/logout", undefined, {
        cookie: "pos_admin_refresh_token=old-admin-refresh",
      }),
    );

    expect(response.status).toBe(204);
    expect(calls[0]?.url).toBe("http://localhost:3000/v1/admin/auth/logout");
    expect(calls[0]?.init.body).toBe(
      JSON.stringify({ refreshToken: "old-admin-refresh" }),
    );
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("pos_admin_refresh_token=");
    expect(setCookie).toContain("Max-Age=0");
  });

  it("ignores the user refresh cookie and does not call the backend", async () => {
    const calls = stubBackend(() => new Response(null, { status: 204 }));

    const response = await adminLogout(
      authRequest("/api/admin/auth/logout", undefined, {
        cookie: "pos_user_refresh_token=user-refresh",
      }),
    );

    expect(response.status).toBe(204);
    expect(calls).toHaveLength(0);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});
