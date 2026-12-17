/*
 * API client tests over MSW (Web PLAN 3.1). These cases run the real
 * global fetch through the shared handlers in `tests/unit/api`, which is
 * clearer than a fake fetch for request/response contract behavior. The
 * fake-fetch suite (`client.test.ts`) keeps abort, network-failure and
 * header-construction cases that MSW cannot express as directly.
 */
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { ApiError, createApiClient } from "@/lib/api/client";
import type { MeResponse, PlanListResponse } from "@/lib/api/types";
import { http, HttpResponse } from "msw";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";

beforeAll(() => {
  server.listen();
});

beforeEach(() => {
  server.use(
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
  );
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("ApiClient over MSW", () => {
  it("reads the public plan list through the shared handler", async () => {
    const client = createApiClient({ baseUrl: "http://localhost:3000" });

    const result = await client.get<PlanListResponse>("/v1/billing/plans", {
      withAuth: false,
    });

    expect(result.data[0]).toEqual({
      code: "cafe-monthly",
      name: "Cafe Monthly",
      description: "Monthly cafe plan",
      interval: "MONTHLY",
      priceKurus: 49900,
      currency: "TRY",
    });
    expect(result.meta).toEqual({ nextCursor: null, hasMore: false });
  });

  it("maps the MSW 401 envelope to ApiError when no token is injected", async () => {
    const client = createApiClient({ baseUrl: "http://localhost:3000" });

    const failure = await client
      .get<MeResponse>("/v1/auth/me")
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(401);
    expect((failure as ApiError).code).toBe("AUTHENTICATION_REQUIRED");
    expect((failure as ApiError).requestId).toBe("req-msw-401");
  });

  it("sends the injected bearer token and reads me", async () => {
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      getAccessToken: () => "msw-access-token",
    });

    const me = await client.get<MeResponse>("/v1/auth/me");

    expect(me.businessId).toBe("business-1");
    expect(me.userRole).toBe("OWNER");
    expect(me.businessStatus).toBe("ACTIVE");
  });
});
