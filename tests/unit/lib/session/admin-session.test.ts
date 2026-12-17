// @vitest-environment jsdom
/*
 * Admin session tests (Web PLAN 9.1). The admin session must talk to
 * its own endpoints (`/api/admin/auth/refresh` and
 * `/api/admin/auth/logout`) and use distinct lock/channel names, while
 * the user session keeps the user endpoints. These tests stub the
 * global fetch so the default refresh/logout transports are exercised
 * without a backend.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ADMIN_REFRESH_LOCK,
  ADMIN_SESSION_CHANNEL,
  REFRESH_LOCK,
  SESSION_CHANNEL,
  adminSession,
  session,
} from "@/lib/session/session";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function tokenBody() {
  return { accessToken: "admin-access-1", expiresIn: 900 };
}

afterEach(() => {
  vi.unstubAllGlobals();
  // Reset the singletons so each test starts from a clean restore.
  adminSession.clearSession();
  session.clearSession();
});

describe("admin session endpoints", () => {
  it("restores via the admin refresh endpoint only", async () => {
    let requestedUrl: string | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return jsonResponse(tokenBody());
    });
    vi.stubGlobal("fetch", fetchMock);

    await adminSession.restoreSession();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(requestedUrl).toBe("/api/admin/auth/refresh");
  });

  it("signs out through the admin logout endpoint only", async () => {
    let requestedUrl: string | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return new Response(null, { status: 204 });
    });
    vi.stubGlobal("fetch", fetchMock);

    adminSession.adoptTokens({
      accessToken: "admin-access-1",
      expiresIn: 900,
    });
    await adminSession.signOut();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(requestedUrl).toBe("/api/admin/auth/logout");
  });

  it("uses distinct channel and lock names from the user session", () => {
    expect(ADMIN_SESSION_CHANNEL).toBe("pos-admin-session");
    expect(ADMIN_REFRESH_LOCK).toBe("pos-admin-session-refresh");
    expect(ADMIN_SESSION_CHANNEL).not.toBe(SESSION_CHANNEL);
    expect(ADMIN_REFRESH_LOCK).not.toBe(REFRESH_LOCK);
  });
});

describe("user session endpoints (cross-check)", () => {
  it("restores via the user refresh endpoint only", async () => {
    let requestedUrl: string | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return jsonResponse(tokenBody());
    });
    vi.stubGlobal("fetch", fetchMock);

    await session.restoreSession();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(requestedUrl).toBe("/api/auth/refresh");
  });
});
