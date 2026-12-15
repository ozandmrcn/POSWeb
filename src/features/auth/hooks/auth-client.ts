/*
 * Same-origin client for the token-issuing auth handlers (Web PLAN 3.1b/3.3).
 *
 * Login, logout, refresh, switch-business and create-business must go
 * through our own `/api/auth/*` Next route handlers (decision D2): they
 * strip the refresh token from the body and store it in the httpOnly
 * cookie. Calling the backend origin directly from the browser would put
 * the refresh token in a response body JavaScript can read, so the client
 * used here is pinned to a relative (same-origin) base URL — never
 * `NEXT_PUBLIC_API_URL`. The shared `apiClient` stays for direct backend
 * calls that issue no tokens (register, plans, `GET /v1/auth/me`).
 */
import { createApiClient, type ApiClient } from "@/lib/api/client";
import type { SessionManager } from "@/lib/session/session";

/**
 * One shared same-origin client. `baseUrl: ""` keeps request paths
 * relative, which the browser resolves against the web origin; tests can
 * inject a client pointed at the MSW origin instead.
 */
export function createSameOriginAuthClient(): ApiClient {
  return createApiClient({ baseUrl: "" });
}

export const sameOriginAuthClient: ApiClient = createSameOriginAuthClient();

/**
 * Same-origin client that also forwards the session access token. The
 * create-business and switch-business handlers need it: both issue a
 * fresh token pair, so they must stay behind `/api/auth/*` (cookie
 * stripping), but the backend also requires the CURRENT access token
 * (a claim-less token may create its first business). The token is read
 * lazily per request, so the client never holds a stale one.
 */
export function createSameOriginAuthenticatedClient(
  manager: SessionManager,
): ApiClient {
  return createApiClient({
    baseUrl: "",
    getAccessToken: () => manager.getAccessToken(),
  });
}
