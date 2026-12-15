/*
 * Route handler tests for the auth cookie layer (Web PLAN 3.2). Handlers
 * are invoked directly with NextRequest objects and a stubbed global
 * fetch standing in for the backend, so the real cookie, CSRF and
 * forwarding code runs without a live backend. These are the guards for
 * the rule that a refresh token must never appear in a response body.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as refresh } from "@/app/api/auth/refresh/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as switchBusiness } from "@/app/api/auth/switch-business/route";
import { POST as createBusiness } from "@/app/api/auth/businesses/route";

interface CapturedCall {
  url: string;
  init: RequestInit;
}

function tokensBody(refreshToken: string) {
  return {
    accessToken: "access-1",
    refreshToken,
    sessionId: "session-1",
    expiresIn: 900,
    activeBusinessId: null,
    businesses: [],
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

describe("login handler", () => {
  it("strips the refresh token from the body and stores it in an httpOnly cookie", async () => {
    const calls = stubBackend(() => jsonResponse(tokensBody("secret-refresh")));

    const response = await login(
      authRequest(
        "/api/auth/login",
        { email: "a@b.test", password: "pw" },
        {
          "x-forwarded-for": "203.0.113.9",
        },
      ),
    );
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).not.toContain("refreshToken");
    expect(text).not.toContain("secret-refresh");
    expect(JSON.parse(text)).toMatchObject({ accessToken: "access-1" });
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("pos_user_refresh_token=secret-refresh");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Path=/api/auth");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).toContain("Max-Age=2592000");
    expect(calls[0]?.url).toBe("http://localhost:3000/v1/auth/login");
    expect(new Headers(calls[0]?.init.headers).get("x-forwarded-for")).toBe(
      "203.0.113.9",
    );
  });

  it("marks the cookie Secure in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    stubBackend(() => jsonResponse(tokensBody("secret-refresh")));

    const response = await login(
      authRequest("/api/auth/login", { email: "a@b.test", password: "pw" }),
    );

    expect(response.headers.get("set-cookie")).toContain("Secure");
  });

  it("passes backend errors through without setting a cookie", async () => {
    stubBackend(() =>
      jsonResponse(
        { error: { code: "INVALID_CREDENTIALS", message: "Nope" } },
        401,
      ),
    );

    const response = await login(
      authRequest("/api/auth/login", { email: "a@b.test", password: "wrong" }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: { code: "INVALID_CREDENTIALS", message: "Nope" },
    });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("forwards a backend Retry-After header on a 429 without setting a cookie", async () => {
    stubBackend(
      () =>
        new Response(
          JSON.stringify({
            error: { code: "RATE_LIMITED", message: "Too many attempts." },
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": "30",
            },
          },
        ),
    );

    const response = await login(
      authRequest("/api/auth/login", { email: "a@b.test", password: "pw" }),
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("30");
    expect((await response.json()).error.code).toBe("RATE_LIMITED");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("refresh handler", () => {
  it("always stores the rotated refresh token and strips it from the body", async () => {
    const calls = stubBackend(() =>
      jsonResponse(tokensBody("rotated-refresh")),
    );

    const response = await refresh(
      authRequest("/api/auth/refresh", undefined, {
        cookie: "pos_user_refresh_token=old-refresh",
      }),
    );
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).not.toContain("rotated-refresh");
    expect(response.headers.get("set-cookie")).toContain(
      "pos_user_refresh_token=rotated-refresh",
    );
    expect(calls[0]?.url).toBe("http://localhost:3000/v1/auth/refresh");
    expect(calls[0]?.init.body).toBe(
      JSON.stringify({ refreshToken: "old-refresh" }),
    );
  });

  it("clears the cookie on backend 401", async () => {
    stubBackend(() =>
      jsonResponse(
        { error: { code: "INVALID_REFRESH_TOKEN", message: "Revoked" } },
        401,
      ),
    );

    const response = await refresh(
      authRequest("/api/auth/refresh", undefined, {
        cookie: "pos_user_refresh_token=old-refresh",
      }),
    );

    expect(response.status).toBe(401);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("pos_user_refresh_token=");
    expect(setCookie).toContain("Max-Age=0");
  });

  it("rejects refresh without a cookie and clears any stale value", async () => {
    const calls = stubBackend(() => jsonResponse(tokensBody("unused")));

    const response = await refresh(authRequest("/api/auth/refresh", undefined));

    expect(response.status).toBe(401);
    expect(calls).toHaveLength(0);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

describe("logout handler", () => {
  it("clears the cookie even when the backend call fails", async () => {
    stubBackend(() => Promise.reject(new TypeError("backend down")));

    const response = await logout(
      authRequest("/api/auth/logout", undefined, {
        cookie: "pos_user_refresh_token=old-refresh",
      }),
    );

    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

describe("switch-business and create-business handlers", () => {
  it("forwards the authorization header and strips the new refresh token", async () => {
    const calls = stubBackend(() =>
      jsonResponse(tokensBody("switched-refresh")),
    );

    const response = await switchBusiness(
      authRequest(
        "/api/auth/switch-business",
        { businessId: "business-2" },
        { authorization: "Bearer access-1" },
      ),
    );

    expect(response.status).toBe(200);
    expect(new Headers(calls[0]?.init.headers).get("authorization")).toBe(
      "Bearer access-1",
    );
    expect(await response.text()).not.toContain("switched-refresh");
    expect(response.headers.get("set-cookie")).toContain(
      "pos_user_refresh_token=switched-refresh",
    );
  });

  it("preserves the 201 from create business while stripping the token", async () => {
    stubBackend(() => jsonResponse(tokensBody("first-refresh"), 201));

    const response = await createBusiness(
      authRequest(
        "/api/auth/businesses",
        { name: "Test Cafe" },
        { authorization: "Bearer access-1" },
      ),
    );

    expect(response.status).toBe(201);
    expect(await response.text()).not.toContain("first-refresh");
  });
});

describe("CSRF origin guard", () => {
  it("rejects a foreign origin without calling the backend", async () => {
    const calls = stubBackend(() => jsonResponse(tokensBody("unused")));

    const response = await login(
      authRequest(
        "/api/auth/login",
        { email: "a@b.test" },
        {
          origin: "https://evil.example",
        },
      ),
    );

    expect(response.status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it("rejects a missing origin on state-changing handlers", async () => {
    const calls = stubBackend(() => jsonResponse(tokensBody("unused")));
    const request = new NextRequest("http://localhost:3001/api/auth/login", {
      method: "POST",
      headers: {
        host: "localhost:3001",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email: "a@b.test" }),
    });

    const response = await login(request);

    expect(response.status).toBe(403);
    expect(calls).toHaveLength(0);
  });
});
