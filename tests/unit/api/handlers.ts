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
