/*
 * Shared MSW handlers for the API client unit tests (Web PLAN 3.1).
 *
 * Handlers mock the backend at the HTTP layer on the same origin the
 * client tests configure (`http://localhost:3000`), so the real global
 * fetch path runs instead of an injected fake. Abort and transport-failure
 * cases stay in the fake-fetch suite, where MSW interception would only
 * obscure the signal the client receives.
 */
import { http, HttpResponse } from "msw";

const API_BASE = "http://localhost:3000";

export const handlers = [
  /*
   * Auth endpoints for the 3.1b hook tests (plan 3.3). The backend-direct
   * register and me calls are mocked at the backend origin; login/logout
   * are mocked at the SAME origin as our same-origin `/api/auth/*`
   * handlers, whose contract is "stripped tokens, no refreshToken in the
   * body" (the real cookie behavior is covered by auth-routes.test.ts).
   * Deterministic triggers for failures: taken@example.test -> register
   * 409, wrong password -> login 401, ratelimited@example.test -> 429
   * with Retry-After: 30.
   */
  http.post(`${API_BASE}/v1/auth/register`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
    };
    if (body.email === "taken@example.test") {
      return HttpResponse.json(
        {
          error: {
            code: "REGISTRATION_REJECTED",
            message: "Registration could not be completed.",
          },
        },
        { status: 409 },
      );
    }
    return HttpResponse.json(
      {
        user: {
          id: "user-1",
          name: "Test Owner",
          email: body.email ?? "owner@example.test",
        },
      },
      { status: 201 },
    );
  }),
  http.post(`${API_BASE}/api/auth/login`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      password?: string;
    };
    if (body.email === "ratelimited@example.test") {
      return HttpResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many attempts. Retry after the delay.",
          },
        },
        { status: 429, headers: { "Retry-After": "30" } },
      );
    }
    if (body.password !== "correct-password") {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password.",
          },
        },
        { status: 401 },
      );
    }
    return HttpResponse.json({
      accessToken: "access-1",
      sessionId: "session-1",
      expiresIn: 900,
      activeBusinessId: null,
      businesses: [],
    });
  }),
  http.post(
    `${API_BASE}/api/auth/logout`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get(`${API_BASE}/v1/billing/plans`, () =>
    HttpResponse.json({
      data: [
        {
          code: "cafe-monthly",
          name: "Cafe Monthly",
          description: "Monthly cafe plan",
          interval: "MONTHLY",
          priceKurus: 49900,
          currency: "TRY",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    }),
  ),
  /*
   * Business endpoints for the 3.1c hook tests (plan 3.4). Create and
   * switch sit at the same-origin handler paths (cookie behavior itself
   * is covered by auth-routes.test.ts) and require an Authorization
   * header like the real handlers forward; list/detail/rename are mocked
   * at the backend origin. One deterministic business exists.
   */
  http.post(`${API_BASE}/api/auth/businesses`, async ({ request }) => {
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
    const body = (await request.json().catch(() => ({}))) as { name?: string };
    const businessName = body.name ?? "Cafe Yesil";
    return HttpResponse.json({
      accessToken: "access-biz-1",
      sessionId: "session-1",
      expiresIn: 900,
      activeBusinessId: "business-1",
      businesses: [
        {
          businessId: "business-1",
          businessName,
          role: "OWNER",
          status: "PENDING_PAYMENT",
        },
      ],
    });
  }),
  http.post(`${API_BASE}/api/auth/switch-business`, async ({ request }) => {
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
    const body = (await request.json().catch(() => ({}))) as {
      businessId?: string;
    };
    return HttpResponse.json({
      accessToken: "access-biz-2",
      sessionId: "session-1",
      expiresIn: 900,
      activeBusinessId: body.businessId ?? "business-2",
      businesses: [
        {
          businessId: body.businessId ?? "business-2",
          businessName: "Cafe Mavi",
          role: "OWNER",
          status: "ACTIVE",
        },
      ],
    });
  }),
  http.get(`${API_BASE}/v1/businesses`, ({ request }) => {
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
      data: [
        {
          businessId: "business-1",
          businessName: "Cafe Yesil",
          role: "OWNER",
          status: "PENDING_PAYMENT",
        },
        {
          businessId: "business-2",
          businessName: "Cafe Mavi",
          role: "CASHIER",
          status: "ACTIVE",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.get(`${API_BASE}/v1/businesses/:businessId`, ({ request, params }) => {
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
      businessId: params.businessId,
      businessName: "Cafe Yesil",
      role: "OWNER",
      status: "PENDING_PAYMENT",
      accessLevel: "NONE",
      accessEndsAt: null,
      closed: false,
    });
  }),
  http.patch(
    `${API_BASE}/v1/businesses/:businessId`,
    async ({ request, params }) => {
      const body = (await request.json().catch(() => ({}))) as {
        name?: string;
      };
      return HttpResponse.json({
        businessId: params.businessId,
        businessName: body.name ?? "Cafe Yesil",
        role: "OWNER",
        status: "PENDING_PAYMENT",
        accessLevel: "NONE",
        accessEndsAt: null,
        closed: false,
      });
    },
  ),
  http.get(`${API_BASE}/v1/auth/me`, ({ request }) => {
    if (!request.headers.get("Authorization")) {
      return HttpResponse.json(
        {
          error: {
            code: "AUTHENTICATION_REQUIRED",
            message: "Authentication is required.",
            requestId: "req-msw-401",
          },
        },
        { status: 401, headers: { "x-request-id": "req-msw-401" } },
      );
    }
    return HttpResponse.json({
      userId: "user-1",
      userName: "Test Owner",
      userEmail: "owner@example.test",
      userRole: "OWNER",
      businessId: "business-1",
      businessName: "Test Cafe",
      businessStatus: "ACTIVE",
      accessEndsAt: null,
      activeSessionId: "session-1",
      avatarUrl: null,
      defaultAvatarId: null,
    });
  }),
];
