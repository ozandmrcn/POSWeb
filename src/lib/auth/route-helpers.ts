/*
 * Server-only helpers for the auth route handlers (Web PLAN 3.2, D2).
 *
 * Only files under `src/app/api/auth/` import this module. It proxies the
 * backend endpoints that issue refresh tokens, stores the refresh token in
 * an httpOnly cookie, and strips it from every JSON body returned to the
 * browser, so no client-side script ever sees a refresh token. Nothing in
 * here logs tokens, cookies or request bodies.
 *
 * Cookie choices: `SameSite=Lax` plus an Origin check (see
 * `isSameOriginRequest`) gives two independent CSRF layers for our own
 * handlers, while Lax still permits the top-level return navigation from
 * the payment provider back to this origin. `Path=/api/auth` limits the
 * user cookie to these handlers. The name says USER explicitly because the
 * admin session (item 9.1) uses `pos_admin_refresh_token` with
 * `Path=/api/admin/auth`: a handler reads ONLY its own cookie, so a user
 * refresh token can never rotate an admin session or vice versa.
 *
 * Lifetime: the OpenAPI snapshot does not document the refresh lifetime
 * (`AuthTokensDto` only carries the access-token `expiresIn`). The backend
 * default is 30 days (`DEFAULT_REFRESH_TTL_SECONDS` in its auth service,
 * env `REFRESH_TOKEN_TTL`), so the cookie uses the same 30 days; if the
 * backend is configured shorter, its `401` on refresh clears the cookie.
 */
import { NextResponse, type NextRequest } from "next/server";
import type { AuthTokens } from "@/lib/api/types";

export const USER_REFRESH_COOKIE = "pos_user_refresh_token";
export const ADMIN_REFRESH_COOKIE = "pos_admin_refresh_token";

export const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/*
 * Cookie name + path travel together. The path is part of the isolation
 * contract: browsers never send the user cookie to `/api/admin/auth/*`
 * and never send the admin cookie to `/api/auth/*`, in addition to each
 * handler reading only its configured name.
 */
export interface RefreshCookieSettings {
  name: string;
  path: string;
  /** Customer tokens carry no session id (backend Phase 42). */
  sessionless?: boolean;
}

export const USER_COOKIE_SETTINGS: RefreshCookieSettings = {
  name: USER_REFRESH_COOKIE,
  path: "/api/auth",
};

export const ADMIN_COOKIE_SETTINGS: RefreshCookieSettings = {
  name: ADMIN_REFRESH_COOKIE,
  path: "/api/admin/auth",
};

export const CUSTOMER_COOKIE_SETTINGS: RefreshCookieSettings = {
  name: "pos_customer_refresh_token",
  path: "/api/customer/auth",
  sessionless: true,
};

export type StrippedAuthTokens = Omit<AuthTokens, "refreshToken">;

function backendOrigin(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

interface RefreshCookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
}

function cookieOptions(settings: RefreshCookieSettings): RefreshCookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: settings.path,
    maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
  };
}

export function setRefreshCookie(
  response: NextResponse,
  token: string,
  settings: RefreshCookieSettings = USER_COOKIE_SETTINGS,
): void {
  response.cookies.set(settings.name, token, cookieOptions(settings));
}

export function clearRefreshCookie(
  response: NextResponse,
  settings: RefreshCookieSettings = USER_COOKIE_SETTINGS,
): void {
  response.cookies.set(settings.name, "", {
    ...cookieOptions(settings),
    maxAge: 0,
  });
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * CSRF guard for cookie-authenticated handlers: the browser always sends
 * `Origin` on same-origin POSTs, so a missing or mismatched Origin is
 * rejected instead of being trusted.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    return false;
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * The backend rate-limits by client IP, but handler calls originate from
 * the web server, so without forwarding every user would share one IP.
 * Forward the platform's client-IP headers here; the backend owner still
 * decides the matching `TRUST_PROXY` setting (see DECISIONS.md).
 */
export function forwardedClientIpHeaders(request: Request): Headers {
  const headers = new Headers();
  const forwardedFor =
    request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
  if (forwardedFor) {
    headers.set("X-Forwarded-For", forwardedFor);
  }
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) {
    headers.set("X-Forwarded-Proto", proto);
  }
  return headers;
}

/**
 * Splits a backend token response into the refresh token (for the cookie)
 * and the body the browser may see. Returns null when the payload cannot
 * be a token response, so handlers fail closed instead of leaking a
 * malformed body.
 */
export function stripRefreshToken(
  value: unknown,
  sessionless = false,
): { refreshToken: string; body: StrippedAuthTokens } | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const tokens = value as AuthTokens;
  if (
    typeof tokens.refreshToken !== "string" ||
    typeof tokens.accessToken !== "string" ||
    (!sessionless && typeof tokens.sessionId !== "string") ||
    typeof tokens.expiresIn !== "number"
  ) {
    return null;
  }
  const { refreshToken, ...body } = tokens;
  return { refreshToken, body };
}

async function readJsonBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text) {
    return {};
  }
  return JSON.parse(text) as unknown;
}

function backendErrorResponse(
  status: number,
  body: unknown,
  retryAfter?: string | null,
): NextResponse {
  const error = (body as { error?: { code?: unknown; message?: unknown } })
    ?.error;
  // A backend 429 may carry `Retry-After`; forward it unchanged so the
  // browser client can show a real wait time instead of guessing (3.3).
  const headers = retryAfter ? { "Retry-After": retryAfter } : undefined;
  if (typeof error?.code === "string" && typeof error?.message === "string") {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status, headers },
    );
  }
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "The request failed." } },
    { status, headers },
  );
}

async function callBackend(
  request: Request,
  path: string,
  payload: unknown,
  options: { forwardAuthorization: boolean },
): Promise<Response> {
  const headers = forwardedClientIpHeaders(request);
  headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/json");
  if (options.forwardAuthorization) {
    const authorization = request.headers.get("authorization");
    if (authorization) {
      headers.set("Authorization", authorization);
    }
  }
  const idempotencyKey = request.headers.get("idempotency-key");
  if (idempotencyKey) {
    headers.set("Idempotency-Key", idempotencyKey);
  }
  return fetch(`${backendOrigin()}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}

/**
 * Proxies one token-issuing backend endpoint: forwards the JSON body (and
 * the access token when the endpoint needs it), stores the returned
 * refresh token in the cookie, and returns the remaining fields only.
 */
export async function proxyTokenEndpoint(
  request: NextRequest,
  backendPath: string,
  options: { forwardAuthorization: boolean },
  settings: RefreshCookieSettings = USER_COOKIE_SETTINGS,
): Promise<NextResponse> {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "FORBIDDEN", "Request origin is not allowed.");
  }
  let payload: unknown;
  try {
    payload = await readJsonBody(request);
  } catch {
    return errorResponse(400, "VALIDATION_FAILED", "Request body is not JSON.");
  }

  let backendResponse: Response;
  try {
    backendResponse = await callBackend(request, backendPath, payload, options);
  } catch {
    return errorResponse(
      503,
      "SERVICE_UNAVAILABLE",
      "Authentication is temporarily unavailable.",
    );
  }

  const body: unknown = await backendResponse.json().catch(() => null);
  if (!backendResponse.ok) {
    return backendErrorResponse(
      backendResponse.status,
      body,
      backendResponse.headers.get("retry-after"),
    );
  }
  const stripped = stripRefreshToken(body, settings.sessionless);
  if (!stripped) {
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The authentication response was invalid.",
    );
  }
  const response = NextResponse.json(stripped.body, {
    status: backendResponse.status,
  });
  setRefreshCookie(response, stripped.refreshToken, settings);
  return response;
}

/**
 * Refresh rotation: reads the cookie, asks the backend for a new pair,
 * always stores the NEW refresh token, and returns only the access-side
 * fields. A backend `401` clears the cookie so a revoked or replayed
 * session cannot loop.
 */
export async function handleRefresh(
  request: NextRequest,
  settings: RefreshCookieSettings = USER_COOKIE_SETTINGS,
  backendPath = "/v1/auth/refresh",
): Promise<NextResponse> {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "FORBIDDEN", "Request origin is not allowed.");
  }
  const refreshToken = request.cookies.get(settings.name)?.value;
  if (!refreshToken) {
    const response = errorResponse(
      401,
      "INVALID_REFRESH_TOKEN",
      "No refresh session is available.",
    );
    clearRefreshCookie(response, settings);
    return response;
  }

  let backendResponse: Response;
  try {
    backendResponse = await callBackend(
      request,
      backendPath,
      { refreshToken },
      { forwardAuthorization: false },
    );
  } catch {
    return errorResponse(
      503,
      "SERVICE_UNAVAILABLE",
      "Refreshing the session is temporarily unavailable.",
    );
  }

  const body: unknown = await backendResponse.json().catch(() => null);
  if (!backendResponse.ok) {
    const response = backendErrorResponse(
      backendResponse.status,
      body,
      backendResponse.headers.get("retry-after"),
    );
    if (backendResponse.status === 401) {
      clearRefreshCookie(response, settings);
    }
    return response;
  }
  const stripped = stripRefreshToken(body, settings.sessionless);
  if (!stripped) {
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "The authentication response was invalid.",
    );
  }
  const response = NextResponse.json(stripped.body, {
    status: backendResponse.status,
  });
  setRefreshCookie(response, stripped.refreshToken, settings);
  return response;
}

/**
 * Logout: tells the backend to revoke the session when a cookie exists,
 * then clears the cookie no matter what the backend answered, so the
 * browser never keeps a refresh token the user tried to drop.
 */
export async function handleLogout(
  request: NextRequest,
  settings: RefreshCookieSettings = USER_COOKIE_SETTINGS,
  backendPath = "/v1/auth/logout",
): Promise<NextResponse> {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "FORBIDDEN", "Request origin is not allowed.");
  }
  const refreshToken = request.cookies.get(settings.name)?.value;
  if (refreshToken) {
    try {
      await callBackend(
        request,
        backendPath,
        { refreshToken },
        { forwardAuthorization: false },
      );
    } catch {
      // Clearing the cookie below is the security-critical half; a backend
      // outage must not trap the session in the browser.
    }
  }
  const response = new NextResponse(null, { status: 204 });
  clearRefreshCookie(response, settings);
  return response;
}
