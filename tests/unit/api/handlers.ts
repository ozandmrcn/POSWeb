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
import { turkishInsensitiveMatch } from "@/lib/string-utils";

const API_BASE = "http://localhost:3000";

/*
 * Deterministic product fixtures keyed by barcode for the 3.1k barcode
 * endpoint handlers. The same code may exist in another business, but the
 * backend scopes lookups to the caller's tenant, so one code maps to one
 * product here.
 */
const barcodeProducts: Record<
  string,
  { id: string; name: string; barcodes: string[]; isActive: boolean }
> = {
  "8690123456789": {
    id: "prod-1",
    name: "Latte",
    barcodes: ["8690123456789"],
    isActive: true,
  },
  "8690123456796": {
    id: "prod-2",
    name: "Cappuccino",
    barcodes: ["8690123456796"],
    isActive: true,
  },
};
const isValidBarcode = (code: string) => /^[0-9A-Za-z]{1,64}$/.test(code);

/* A minimal table row for the reorder handlers; the full GET list above is
 * authoritative for the screens. */
function tableRow(id: string, name: string, seats: number, sortOrder: number) {
  return {
    id,
    name,
    seats,
    isActive: true,
    sortOrder,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
  };
}

/*
 * Mutable state for permissions tests (shared across handlers).
 * This module-level state is reset by `resetPermissionsState()` between tests.
 */
const permissionsState = {
  cashier: {
    role: "CASHIER",
    permissions: ["BILLS_READ", "BILLS_OPEN", "BILLS_ADD_ITEMS"],
    enforceWorkingHours: false,
    isCustomized: false,
  },
  waiter: {
    role: "WAITER",
    permissions: ["BILLS_READ", "BILLS_OPEN", "BILLS_ADD_ITEMS"],
    enforceWorkingHours: false,
    isCustomized: false,
  },
  workingHours: {
    enabled: true,
    startTime: "09:00" as string | null,
    endTime: "17:00" as string | null,
    daysOfWeek: [1, 2, 3, 4, 5],
    timezone: "Europe/Istanbul",
  },
};

// Reset function for test isolation
export function resetPermissionsState() {
  permissionsState.cashier.permissions = [
    "BILLS_READ",
    "BILLS_OPEN",
    "BILLS_ADD_ITEMS",
  ];
  permissionsState.cashier.enforceWorkingHours = false;
  permissionsState.cashier.isCustomized = false;
  permissionsState.waiter.permissions = [
    "BILLS_READ",
    "BILLS_OPEN",
    "BILLS_ADD_ITEMS",
  ];
  permissionsState.waiter.enforceWorkingHours = false;
  permissionsState.waiter.isCustomized = false;
  permissionsState.workingHours.enabled = true;
  permissionsState.workingHours.startTime = "09:00";
  permissionsState.workingHours.endTime = "17:00";
  permissionsState.workingHours.daysOfWeek = [1, 2, 3, 4, 5];
  permissionsState.workingHours.timezone = "Europe/Istanbul";
}

const tableArea = (id: string, name: string, sortOrder = 0) => ({
  id,
  name,
  sortOrder,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
});

export const handlers = [
  http.get(`${API_BASE}/v1/health`, () => HttpResponse.json({ status: "ok" })),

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
  http.post(`${API_BASE}/v1/auth/password/forgot`, () =>
    HttpResponse.json(
      {
        message:
          "If an account matches this email address, a password reset code has been sent.",
      },
      { status: 202 },
    ),
  ),
  http.post(`${API_BASE}/v1/auth/password/reset`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { code?: string };
    if (body.code !== "123456") {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_PASSWORD_RESET",
            message: "The code is invalid or expired.",
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json({ success: true });
  }),
  http.post(`${API_BASE}/v1/auth/password/change`, ({ request }) => {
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
    return new HttpResponse(null, { status: 204 });
  }),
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
  http.post(`${API_BASE}/v1/billing/subscriptions`, async ({ request }) => {
    if (
      !request.headers.get("Authorization") ||
      !request.headers.get("Idempotency-Key")
    ) {
      return HttpResponse.json(
        {
          error: {
            code: "AUTHENTICATION_REQUIRED",
            message: "Authentication or idempotency is required.",
          },
        },
        { status: 401 },
      );
    }
    const body = (await request.json().catch(() => ({}))) as {
      planCode?: string;
    };
    return HttpResponse.json(
      {
        id: "checkout-1",
        planCode: body.planCode ?? "cafe-monthly",
        token: "checkout-token",
        checkoutFormContent: "<form id=iyzico></form>",
        tokenExpiresAt: "2026-01-01T10:30:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.post(`${API_BASE}/v1/billing/subscriptions/cancel`, ({ request }) => {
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
    return new HttpResponse(null, { status: 204 });
  }),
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
  http.get(`${API_BASE}/v1/businesses/business-3`, ({ request }) => {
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
      businessId: "business-3",
      businessName: "Cafe Pembe",
      role: "OWNER",
      status: "ACTIVE",
      accessLevel: "FULL",
      accessEndsAt: "2027-01-15T10:30:00.000Z",
      closed: false,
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
  /*
   * Menu endpoints for the 3.1d hook tests. All require an Authorization
   * header like the real backend. Deterministic data for categories,
   * products, default images, and image generation.
   */
  http.get(`${API_BASE}/v1/categories`, ({ request }) => {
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
          id: "cat-1",
          name: "Hot Drinks",
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
        {
          id: "cat-2",
          name: "Cold Drinks",
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.get(`${API_BASE}/v1/categories/:categoryId`, ({ request, params }) => {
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
      id: params.categoryId,
      name: "Hot Drinks",
      isActive: true,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    });
  }),
  http.post(`${API_BASE}/v1/categories`, async ({ request }) => {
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
    return HttpResponse.json(
      {
        id: "cat-new",
        name: body.name ?? "New Category",
        isActive: true,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T10:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.patch(
    `${API_BASE}/v1/categories/:categoryId`,
    async ({ request, params }) => {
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
        name?: string;
        isActive?: boolean;
      };
      return HttpResponse.json({
        id: params.categoryId,
        name: body.name ?? "Hot Drinks",
        isActive: body.isActive ?? true,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  http.delete(`${API_BASE}/v1/categories/:categoryId`, ({ request }) => {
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
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(`${API_BASE}/v1/products`, ({ request }) => {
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
          id: "prod-1",
          categoryId: "cat-1",
          name: "Latte",
          unitPriceKurus: 9500,
          vatRatePercent: 10,
          currency: "TRY",
          isActive: true,
          barcodes: ["8690123456789"],
          trackStock: false,
          stockQuantity: 0,
          lowStockThreshold: null,
          imageUrl: null,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
        {
          id: "prod-2",
          categoryId: "cat-1",
          name: "Cappuccino",
          unitPriceKurus: 9500,
          vatRatePercent: 10,
          currency: "TRY",
          isActive: true,
          barcodes: ["8690123456796"],
          trackStock: true,
          stockQuantity: 20,
          lowStockThreshold: 5,
          imageUrl: null,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.get(`${API_BASE}/v1/products/:productId`, ({ request, params }) => {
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
      id: params.productId,
      categoryId: "cat-1",
      name: "Latte",
      unitPriceKurus: 9500,
      vatRatePercent: 10,
      currency: "TRY",
      isActive: true,
      barcodes: ["8690123456789"],
      trackStock: false,
      stockQuantity: 0,
      lowStockThreshold: null,
      imageUrl: null,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    });
  }),
  http.post(`${API_BASE}/v1/products`, async ({ request }) => {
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
      name?: string;
      unitPriceKurus?: number;
      vatRatePercent?: number;
      currency?: string;
      categoryId?: string;
    };
    return HttpResponse.json(
      {
        id: "prod-new",
        categoryId: body.categoryId ?? "cat-1",
        name: body.name ?? "New Product",
        unitPriceKurus: body.unitPriceKurus ?? 10000,
        vatRatePercent: body.vatRatePercent ?? 10,
        currency: body.currency ?? "TRY",
        isActive: true,
        barcodes: [],
        trackStock: false,
        stockQuantity: 0,
        lowStockThreshold: null,
        imageUrl: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T10:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.patch(
    `${API_BASE}/v1/products/:productId`,
    async ({ request, params }) => {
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
        name?: string;
        unitPriceKurus?: number;
        vatRatePercent?: number;
        currency?: string;
        categoryId?: string | null;
        isActive?: boolean;
      };
      return HttpResponse.json({
        id: params.productId,
        categoryId: body.categoryId ?? "cat-1",
        name: body.name ?? "Latte",
        unitPriceKurus: body.unitPriceKurus ?? 9500,
        vatRatePercent: body.vatRatePercent ?? 10,
        currency: body.currency ?? "TRY",
        isActive: body.isActive ?? true,
        barcodes: ["8690123456789"],
        trackStock: false,
        stockQuantity: 0,
        lowStockThreshold: null,
        imageUrl: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  http.delete(`${API_BASE}/v1/products/:productId`, ({ request }) => {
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
    return new HttpResponse(null, { status: 204 });
  }),
  http.put(
    `${API_BASE}/v1/products/:productId/image`,
    ({ request, params }) => {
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
        id: params.productId,
        categoryId: "cat-1",
        name: "Latte",
        unitPriceKurus: 9500,
        vatRatePercent: 10,
        currency: "TRY",
        isActive: true,
        imageUrl:
          "https://images.example.com/tenants/biz-1/products/prod-1.jpg",
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  http.put(
    `${API_BASE}/v1/products/:productId/image/default`,
    async ({ request, params }) => {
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
      const body = (await request.json().catch(() => ({}))) as { id?: string };
      return HttpResponse.json({
        id: params.productId,
        categoryId: "cat-1",
        name: "Latte",
        unitPriceKurus: 9500,
        vatRatePercent: 10,
        currency: "TRY",
        isActive: true,
        imageUrl: `https://images.example.com/library/product-images/${body.id ?? "latte"}.png`,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  http.post(
    `${API_BASE}/v1/products/:productId/image/from-preview`,
    async ({ request, params }) => {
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
        previewId?: string;
      };
      return HttpResponse.json({
        id: params.productId,
        categoryId: "cat-1",
        name: "Latte",
        unitPriceKurus: 9500,
        vatRatePercent: 10,
        currency: "TRY",
        isActive: true,
        imageUrl: `https://images.example.com/tenants/biz-1/products/${body.previewId ?? "preview-1"}.jpg`,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  http.delete(`${API_BASE}/v1/products/:productId/image`, ({ request }) => {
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
    // The OpenAPI contract answers 204 with no body, not the product.
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(`${API_BASE}/v1/product-images`, ({ request }) => {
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
    // PLAN 6.3: with a `q` the list narrows to Turkish-insensitive
    // name matches (the backend ranks suggestions; here a simple
    // filter on the fixture names keeps the mock deterministic).
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const all = [
      {
        id: "cay",
        nameTr: "Çay",
        nameEn: "Tea",
        imageUrl: "https://images.example.com/library/product-images/cay.png",
      },
      {
        id: "latte",
        nameTr: "Latte",
        nameEn: "Latte",
        imageUrl: "https://images.example.com/library/product-images/latte.png",
      },
    ];
    const data = q
      ? all.filter(
          (img) =>
            turkishInsensitiveMatch(img.id, q) ||
            turkishInsensitiveMatch(img.nameTr, q) ||
            turkishInsensitiveMatch(img.nameEn, q),
        )
      : all;
    return HttpResponse.json({
      data,
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.post(
    `${API_BASE}/v1/products/image-generations`,
    async ({ request }) => {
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
        prompt?: string;
      };
      if (body.prompt === "ratelimit") {
        return HttpResponse.json(
          {
            error: {
              code: "IMAGE_GENERATION_LIMIT_EXCEEDED",
              message: "Image generation limit exceeded.",
            },
          },
          { status: 429 },
        );
      }
      if (body.prompt === "disabled") {
        return HttpResponse.json(
          {
            error: {
              code: "FEATURE_DISABLED",
              message: "AI image generation is not available.",
            },
          },
          { status: 503 },
        );
      }
      return HttpResponse.json(
        {
          previewId: "preview-1",
          previewUrl:
            "https://images.example.com/tenants/biz-1/previews/preview-1.jpg",
          expiresAt: "2026-01-01T10:30:00.000Z",
        },
        { status: 201 },
      );
    },
  ),
  /*
   * Product barcode endpoints for the 3.1k hook tests. All require an
   * Authorization header like the real backend. The lookup is tenant
   * scoped: known codes return their product (with `isActive`), unknown or
   * foreign codes answer 404, and malformed GTINs answer 400. Attach and
   * detach answer 200 with the product's updated `barcodes[]`, 400 for an
   * invalid code format, and 404 for an unknown product.
   */
  http.get(
    `${API_BASE}/v1/products/by-barcode/:code`,
    ({ request, params }) => {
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
      const code = String(params.code);
      if (!isValidBarcode(code)) {
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "The barcode format is invalid.",
            },
          },
          { status: 400 },
        );
      }
      const product = barcodeProducts[code];
      if (!product) {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Product not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json({
        id: product.id,
        categoryId: "cat-1",
        name: product.name,
        unitPriceKurus: 9500,
        vatRatePercent: 10,
        currency: "TRY",
        isActive: product.isActive,
        barcodes: product.barcodes,
        trackStock: false,
        stockQuantity: 0,
        lowStockThreshold: null,
        imageUrl: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T10:00:00.000Z",
      });
    },
  ),
  http.put(
    `${API_BASE}/v1/products/:productId/barcodes/:code`,
    ({ request, params }) => {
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
      const code = String(params.code);
      if (!isValidBarcode(code)) {
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "The barcode format is invalid.",
            },
          },
          { status: 400 },
        );
      }
      const product = Object.values(barcodeProducts).find(
        (p) => p.id === String(params.productId),
      );
      if (!product) {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Product not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json({
        id: product.id,
        categoryId: "cat-1",
        name: product.name,
        unitPriceKurus: 9500,
        vatRatePercent: 10,
        currency: "TRY",
        isActive: true,
        barcodes: product.barcodes.includes(code)
          ? product.barcodes
          : [...product.barcodes, code],
        trackStock: false,
        stockQuantity: 0,
        lowStockThreshold: null,
        imageUrl: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  http.delete(
    `${API_BASE}/v1/products/:productId/barcodes/:code`,
    ({ request, params }) => {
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
      const code = String(params.code);
      if (!isValidBarcode(code)) {
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "The barcode format is invalid.",
            },
          },
          { status: 400 },
        );
      }
      const product = Object.values(barcodeProducts).find(
        (p) => p.id === String(params.productId),
      );
      if (!product) {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Product not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json({
        id: product.id,
        categoryId: "cat-1",
        name: product.name,
        unitPriceKurus: 9500,
        vatRatePercent: 10,
        currency: "TRY",
        isActive: true,
        barcodes: product.barcodes.filter((c) => c !== code),
        trackStock: false,
        stockQuantity: 0,
        lowStockThreshold: null,
        imageUrl: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  /*
   * Table endpoints for the 3.1e hook tests. All require an Authorization
   * header like the real backend. `seats` is a plain number on the wire;
   * the generated TS type for it is a schema quirk (see the update-table
   * hook note), so the handlers type the request body locally.
   */
  http.get(`${API_BASE}/v1/tables`, ({ request }) => {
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
          id: "table-1",
          name: "Table 1",
          seats: 4,
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
        {
          id: "table-2",
          name: "Table 2",
          seats: 2,
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.get(`${API_BASE}/v1/tables/:tableId`, ({ request, params }) => {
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
      id: params.tableId,
      name: "Table 1",
      seats: 4,
      isActive: true,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    });
  }),
  http.post(`${API_BASE}/v1/tables`, async ({ request }) => {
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
      name?: string;
      seats?: number | null;
    };
    return HttpResponse.json(
      {
        id: "table-new",
        name: body.name ?? "New Table",
        seats: body.seats ?? null,
        isActive: true,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T10:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.patch(`${API_BASE}/v1/tables/:tableId`, async ({ request, params }) => {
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
      name?: string;
      seats?: number | null;
      isActive?: boolean;
    };
    return HttpResponse.json({
      id: params.tableId,
      name: body.name ?? "Table 1",
      seats: body.seats ?? 4,
      isActive: body.isActive ?? true,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T11:00:00.000Z",
    });
  }),
  http.delete(`${API_BASE}/v1/tables/:tableId`, ({ request }) => {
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
    return new HttpResponse(null, { status: 204 });
  }),
  /*
   * Table order (Web PLAN 21.1). Accepts the full ordered id list and answers
   * the reordered tables; anything missing, duplicated or unknown is a 409
   * CONFLICT, like the backend.
   */
  http.put(`${API_BASE}/v1/tables/order`, async ({ request }) => {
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
      tableIds?: string[];
    };
    const tableIds = body.tableIds ?? [];
    const known = new Set(["table-1", "table-2"]);
    const isPermutation =
      tableIds.length === 2 &&
      new Set(tableIds).size === 2 &&
      tableIds.every((id) => known.has(id));
    if (!isPermutation) {
      return HttpResponse.json(
        { error: { code: "CONFLICT", message: "The table order changed." } },
        { status: 409 },
      );
    }
    return HttpResponse.json({
      data: tableIds.map((id, index) =>
        tableRow(
          id,
          id === "table-1" ? "Table 1" : "Table 2",
          id === "table-1" ? 4 : 2,
          index,
        ),
      ),
    });
  }),
  /*
   * Table areas (Web PLAN 18.2). The default cafe has none, like a cafe that
   * never used the feature; a test that needs areas overrides the list.
   */
  http.get(`${API_BASE}/v1/table-areas`, () =>
    HttpResponse.json({
      data: [],
      meta: { nextCursor: null, hasMore: false },
    }),
  ),
  http.post(`${API_BASE}/v1/table-areas`, async ({ request }) => {
    const { name } = (await request.json()) as { name: string };
    return HttpResponse.json(tableArea("area-new", name), { status: 201 });
  }),
  http.put(`${API_BASE}/v1/table-areas/order`, async ({ request }) => {
    const { areaIds } = (await request.json()) as { areaIds: string[] };
    return HttpResponse.json({
      data: areaIds.map((id, index) => tableArea(id, `Area ${id}`, index)),
    });
  }),
  http.post(`${API_BASE}/v1/table-areas/assign`, async ({ request }) => {
    const body = (await request.json()) as {
      areaId: string | null;
      tableIds: string[];
    };
    return HttpResponse.json({
      data: body.tableIds.map((id) => ({ id, name: id, areaId: body.areaId })),
    });
  }),
  http.patch(
    `${API_BASE}/v1/table-areas/:areaId`,
    async ({ request, params }) => {
      const { name } = (await request.json()) as { name: string };
      return HttpResponse.json(tableArea(String(params.areaId), name));
    },
  ),
  http.delete(
    `${API_BASE}/v1/table-areas/:areaId`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  /*
   * Bill endpoints for the 3.1f hook tests. All require an Authorization
   * header like the real backend. Deterministic bill, item, discount and
   * payment data follows `docs/openapi.json`; money stays integer kurus.
   */
  http.get(`${API_BASE}/v1/bills`, ({ request }) => {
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
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const cursor = url.searchParams.get("cursor");

    // PLAN 16.5 history screen: support CLOSED/CANCELLED lists with a simple
    // two-page cursor so the screen's load-more path is testable. Without a
    // status the historical single OPEN fixture keeps other tests intact.
    if (status === "CLOSED") {
      if (cursor === "page-2") {
        return HttpResponse.json({
          data: [
            {
              id: "bill-closed-2",
              tableId: "table-2",
              billType: "TAKEAWAY",
              status: "CLOSED",
              paymentMethod: "CARD",
              currency: "TRY",
              version: 1,
              items: [
                {
                  id: "item-2",
                  productId: "prod-2",
                  productName: "Espresso",
                  unitPriceKurus: 4000,
                  vatRatePercent: 10,
                  quantity: 1,
                  note: null,
                  lineTotalKurus: 4000,
                },
              ],
              subtotalKurus: 4000,
              discounts: [],
              discountTotalKurus: 0,
              payments: [
                {
                  id: "payment-2",
                  method: "CARD",
                  amountKurus: 4000,
                  tenderedKurus: null,
                  changeDueKurus: 0,
                  unappliedPaymentKurus: 0,
                  terminalReference: null,
                  createdByUserId: "user-1",
                  createdAt: "2026-01-02T09:00:00.000Z",
                  occurredAt: null,
                  voidedAt: null,
                  voidReason: null,
                  voidedByUserId: null,
                },
              ],
              paidTotalKurus: 4000,
              changeDueKurus: 0,
              remainingTotalKurus: 0,
              totalKurus: 4000,
              vatBreakdown: [
                {
                  vatRatePercent: 10,
                  grossKurus: 4000,
                  vatKurus: 364,
                  netKurus: 3636,
                },
              ],
              openedAt: "2026-01-02T08:50:00.000Z",
              closedAt: "2026-01-02T09:05:00.000Z",
              openedOccurredAt: null,
              closedOccurredAt: "2026-01-02T09:05:00.000Z",
              cancellationReason: null,
              cancelledByUserId: null,
              cancelledAt: null,
              createdAt: "2026-01-02T08:50:00.000Z",
              updatedAt: "2026-01-02T09:05:00.000Z",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        });
      }
      return HttpResponse.json({
        data: [
          {
            id: "bill-closed-1",
            tableId: "table-1",
            billType: "DINE_IN",
            status: "CLOSED",
            paymentMethod: "CASH",
            currency: "TRY",
            version: 2,
            items: [
              {
                id: "item-1",
                productId: "prod-1",
                productName: "Latte",
                unitPriceKurus: 9500,
                vatRatePercent: 10,
                quantity: 2,
                note: null,
                lineTotalKurus: 19000,
              },
            ],
            subtotalKurus: 19000,
            discounts: [
              {
                id: "discount-1",
                billItemId: null,
                kind: "FIXED",
                percentBasisPoints: null,
                fixedAmountKurus: 1000,
                appliedAmountKurus: 1000,
                reason: "Loyalty",
                createdByUserId: "user-1",
                createdAt: "2026-01-01T10:30:00.000Z",
              },
            ],
            discountTotalKurus: 1000,
            payments: [
              {
                id: "payment-1",
                method: "CASH",
                amountKurus: 18000,
                tenderedKurus: 20000,
                changeDueKurus: 2000,
                unappliedPaymentKurus: 0,
                terminalReference: null,
                createdByUserId: "user-1",
                createdAt: "2026-01-01T11:00:00.000Z",
                occurredAt: null,
                voidedAt: null,
                voidReason: null,
                voidedByUserId: null,
              },
            ],
            paidTotalKurus: 18000,
            changeDueKurus: 2000,
            remainingTotalKurus: 0,
            totalKurus: 18000,
            vatBreakdown: [
              {
                vatRatePercent: 10,
                grossKurus: 18000,
                vatKurus: 1636,
                netKurus: 16364,
              },
            ],
            openedAt: "2026-01-01T10:00:00.000Z",
            closedAt: "2026-01-01T11:05:00.000Z",
            openedOccurredAt: null,
            closedOccurredAt: "2026-01-01T11:05:00.000Z",
            cancellationReason: null,
            cancelledByUserId: null,
            cancelledAt: null,
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T11:05:00.000Z",
          },
        ],
        meta: { nextCursor: "page-2", hasMore: true },
      });
    }
    if (status === "CANCELLED") {
      return HttpResponse.json({
        data: [
          {
            id: "bill-cancelled-1",
            tableId: "table-3",
            billType: "DINE_IN",
            status: "CANCELLED",
            paymentMethod: null,
            currency: "TRY",
            version: 1,
            items: [
              {
                id: "item-3",
                productId: "prod-3",
                productName: "Water",
                unitPriceKurus: 1000,
                vatRatePercent: 10,
                quantity: 1,
                note: null,
                lineTotalKurus: 1000,
              },
            ],
            subtotalKurus: 1000,
            discounts: [],
            discountTotalKurus: 0,
            payments: [],
            paidTotalKurus: 0,
            changeDueKurus: 0,
            remainingTotalKurus: 1000,
            totalKurus: 1000,
            vatBreakdown: [
              {
                vatRatePercent: 10,
                grossKurus: 1000,
                vatKurus: 91,
                netKurus: 909,
              },
            ],
            openedAt: "2026-01-03T12:00:00.000Z",
            closedAt: null,
            openedOccurredAt: null,
            closedOccurredAt: null,
            cancellationReason: "Customer left",
            cancelledByUserId: "user-1",
            cancelledAt: "2026-01-03T12:30:00.000Z",
            createdAt: "2026-01-03T12:00:00.000Z",
            updatedAt: "2026-01-03T12:30:00.000Z",
          },
        ],
        meta: { nextCursor: null, hasMore: false },
      });
    }
    return HttpResponse.json({
      data: [
        {
          id: "bill-1",
          tableId: "table-1",
          billType: "DINE_IN",
          status: "OPEN",
          paymentMethod: null,
          currency: "TRY",
          version: 1,
          items: [
            {
              id: "item-1",
              productId: "prod-1",
              productName: "Latte",
              unitPriceKurus: 9500,
              vatRatePercent: 10,
              quantity: 2,
              note: null,
              lineTotalKurus: 19000,
            },
          ],
          subtotalKurus: 19000,
          discounts: [],
          discountTotalKurus: 0,
          payments: [],
          paidTotalKurus: 0,
          changeDueKurus: 0,
          remainingTotalKurus: 19000,
          totalKurus: 19000,
          vatBreakdown: [],
          openedAt: "2026-01-01T10:00:00.000Z",
          closedAt: null,
          openedOccurredAt: null,
          closedOccurredAt: null,
          cancellationReason: null,
          cancelledByUserId: null,
          cancelledAt: null,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.get(`${API_BASE}/v1/bills/:billId`, ({ request, params }) => {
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
      id: params.billId,
      tableId: "table-1",
      billType: "DINE_IN",
      status: "OPEN",
      paymentMethod: null,
      currency: "TRY",
      version: 1,
      items: [
        {
          id: "item-1",
          productId: "prod-1",
          productName: "Latte",
          unitPriceKurus: 9500,
          vatRatePercent: 10,
          quantity: 2,
          note: null,
          lineTotalKurus: 19000,
        },
      ],
      subtotalKurus: 19000,
      discounts: [],
      discountTotalKurus: 0,
      payments: [],
      paidTotalKurus: 0,
      changeDueKurus: 0,
      remainingTotalKurus: 19000,
      totalKurus: 19000,
      vatBreakdown: [],
      openedAt: "2026-01-01T10:00:00.000Z",
      closedAt: null,
      openedOccurredAt: null,
      closedOccurredAt: null,
      cancellationReason: null,
      cancelledByUserId: null,
      cancelledAt: null,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    });
  }),
  http.get(`${API_BASE}/v1/bills/:billId/logs`, ({ request, params }) => {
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
          id: "log-1",
          billId: params.billId,
          action: "BILL_OPENED",
          actorUserId: "user-1",
          actorUserName: "Owner",
          details: null,
          createdAt: "2026-01-01T10:00:00.000Z",
        },
        {
          id: "log-2",
          billId: params.billId,
          action: "ITEM_ADDED",
          actorUserId: "user-1",
          actorUserName: "Owner",
          details: null,
          createdAt: "2026-01-01T10:01:00.000Z",
        },
        {
          id: "log-3",
          billId: params.billId,
          action: "BILL_CLOSED",
          actorUserId: "user-1",
          actorUserName: "Owner",
          details: null,
          createdAt: "2026-01-01T10:05:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.post(`${API_BASE}/v1/bills`, async ({ request }) => {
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
      tableId?: string;
      billType?: string;
    };
    if (body.tableId && !body.billType) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "billType is required for a table bill.",
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json(
      {
        id: "bill-new",
        tableId: "table-1",
        billType: "DINE_IN",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 1,
        items: [],
        subtotalKurus: 0,
        discounts: [],
        discountTotalKurus: 0,
        payments: [],
        paidTotalKurus: 0,
        changeDueKurus: 0,
        remainingTotalKurus: 0,
        totalKurus: 0,
        vatBreakdown: [],
        openedAt: "2026-01-01T10:00:00.000Z",
        closedAt: null,
        openedOccurredAt: null,
        closedOccurredAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
        cancelledAt: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T10:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.post(`${API_BASE}/v1/bills/:billId/items`, async ({ request }) => {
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
    return HttpResponse.json(
      {
        id: "bill-1",
        tableId: "table-1",
        billType: "DINE_IN",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 2,
        items: [
          {
            id: "item-1",
            productId: "prod-1",
            productName: "Latte",
            unitPriceKurus: 9500,
            vatRatePercent: 10,
            quantity: 2,
            note: null,
            lineTotalKurus: 19000,
          },
          {
            id: "item-new",
            productId: "prod-2",
            productName: "Cappuccino",
            unitPriceKurus: 9500,
            vatRatePercent: 10,
            quantity: 1,
            note: "extra hot",
            lineTotalKurus: 9500,
          },
        ],
        subtotalKurus: 28500,
        discounts: [],
        discountTotalKurus: 0,
        payments: [],
        paidTotalKurus: 0,
        changeDueKurus: 0,
        remainingTotalKurus: 28500,
        totalKurus: 28500,
        vatBreakdown: [],
        openedAt: "2026-01-01T10:00:00.000Z",
        closedAt: null,
        openedOccurredAt: null,
        closedOccurredAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
        cancelledAt: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      },
      { status: 201 },
    );
  }),

  http.post(`${API_BASE}/v1/bills/:billId/send`, ({ request, params }) => {
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Missing token." } },
        { status: 401 },
      );
    }
    if (!request.headers.get("Idempotency-Key")) {
      return HttpResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Missing key." } },
        { status: 400 },
      );
    }
    return HttpResponse.json({
      stations: [
        {
          station: "KITCHEN",
          items: [
            {
              id: "item-1",
              productName: "Mock coffee",
              quantity: 2,
              note: null,
            },
          ],
        },
      ],
      bill: {
        id: String(params.billId),
        version: 2,
      },
    });
  }),
  http.delete(`${API_BASE}/v1/bills/:billId/items/:itemId`, ({ request }) => {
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
    return new HttpResponse(null, { status: 204 });
  }),
  http.patch(`${API_BASE}/v1/bills/:billId/move`, async ({ request }) => {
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
      id: "bill-1",
      tableId: "table-2",
      status: "OPEN",
      paymentMethod: null,
      currency: "TRY",
      version: 2,
      items: [
        {
          id: "item-1",
          productId: "prod-1",
          productName: "Latte",
          unitPriceKurus: 9500,
          vatRatePercent: 10,
          quantity: 2,
          note: null,
          lineTotalKurus: 19000,
        },
      ],
      subtotalKurus: 19000,
      discounts: [],
      discountTotalKurus: 0,
      payments: [],
      paidTotalKurus: 0,
      changeDueKurus: 0,
      remainingTotalKurus: 19000,
      totalKurus: 19000,
      vatBreakdown: [],
      openedAt: "2026-01-01T10:00:00.000Z",
      closedAt: null,
      openedOccurredAt: null,
      closedOccurredAt: null,
      cancellationReason: null,
      cancelledByUserId: null,
      cancelledAt: null,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T11:00:00.000Z",
    });
  }),
  http.post(`${API_BASE}/v1/bills/:billId/cancel`, async ({ request }) => {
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
      id: "bill-1",
      tableId: "table-1",
      status: "CANCELLED",
      paymentMethod: null,
      currency: "TRY",
      version: 2,
      items: [
        {
          id: "item-1",
          productId: "prod-1",
          productName: "Latte",
          unitPriceKurus: 9500,
          vatRatePercent: 10,
          quantity: 2,
          note: null,
          lineTotalKurus: 19000,
        },
      ],
      subtotalKurus: 19000,
      discounts: [],
      discountTotalKurus: 0,
      payments: [],
      paidTotalKurus: 0,
      changeDueKurus: 0,
      remainingTotalKurus: 19000,
      totalKurus: 19000,
      vatBreakdown: [],
      openedAt: "2026-01-01T10:00:00.000Z",
      closedAt: null,
      openedOccurredAt: null,
      closedOccurredAt: null,
      cancellationReason: "Customer left",
      cancelledByUserId: "user-1",
      cancelledAt: "2026-01-01T11:00:00.000Z",
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T11:00:00.000Z",
    });
  }),
  http.post(`${API_BASE}/v1/bills/:billId/close`, async ({ request }) => {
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
      id: "bill-1",
      tableId: "table-1",
      status: "CLOSED",
      paymentMethod: "CASH",
      currency: "TRY",
      version: 2,
      items: [
        {
          id: "item-1",
          productId: "prod-1",
          productName: "Latte",
          unitPriceKurus: 9500,
          vatRatePercent: 10,
          quantity: 2,
          note: null,
          lineTotalKurus: 19000,
        },
      ],
      subtotalKurus: 19000,
      discounts: [],
      discountTotalKurus: 0,
      payments: [
        {
          id: "payment-1",
          method: "CASH",
          amountKurus: 19000,
          tenderedKurus: 20000,
          changeDueKurus: 1000,
          terminalReference: null,
          createdByUserId: "user-1",
          createdAt: "2026-01-01T11:00:00.000Z",
          occurredAt: null,
          voidedAt: null,
          voidReason: null,
          voidedByUserId: null,
        },
      ],
      paidTotalKurus: 19000,
      changeDueKurus: 1000,
      remainingTotalKurus: 0,
      totalKurus: 19000,
      vatBreakdown: [],
      openedAt: "2026-01-01T10:00:00.000Z",
      closedAt: "2026-01-01T11:00:00.000Z",
      openedOccurredAt: null,
      closedOccurredAt: null,
      cancellationReason: null,
      cancelledByUserId: null,
      cancelledAt: null,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T11:00:00.000Z",
    });
  }),
  http.post(`${API_BASE}/v1/bills/:billId/discounts`, async ({ request }) => {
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
    return HttpResponse.json(
      {
        id: "bill-1",
        tableId: "table-1",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 2,
        items: [
          {
            id: "item-1",
            productId: "prod-1",
            productName: "Latte",
            unitPriceKurus: 9500,
            vatRatePercent: 10,
            quantity: 2,
            note: null,
            lineTotalKurus: 19000,
          },
        ],
        subtotalKurus: 19000,
        discounts: [
          {
            id: "discount-1",
            billItemId: null,
            kind: "PERCENT",
            percentBasisPoints: 1000,
            fixedAmountKurus: null,
            appliedAmountKurus: 1900,
            reason: "Loyalty",
            createdByUserId: "user-1",
            createdAt: "2026-01-01T11:00:00.000Z",
          },
        ],
        discountTotalKurus: 1900,
        payments: [],
        paidTotalKurus: 0,
        changeDueKurus: 0,
        remainingTotalKurus: 17100,
        totalKurus: 17100,
        vatBreakdown: [],
        openedAt: "2026-01-01T10:00:00.000Z",
        closedAt: null,
        openedOccurredAt: null,
        closedOccurredAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
        cancelledAt: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.delete(
    `${API_BASE}/v1/bills/:billId/discounts/:discountId`,
    ({ request }) => {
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
        id: "bill-1",
        tableId: "table-1",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 2,
        items: [
          {
            id: "item-1",
            productId: "prod-1",
            productName: "Latte",
            unitPriceKurus: 9500,
            vatRatePercent: 10,
            quantity: 2,
            note: null,
            lineTotalKurus: 19000,
          },
        ],
        subtotalKurus: 19000,
        discounts: [],
        discountTotalKurus: 0,
        payments: [],
        paidTotalKurus: 0,
        changeDueKurus: 0,
        remainingTotalKurus: 19000,
        totalKurus: 19000,
        vatBreakdown: [],
        openedAt: "2026-01-01T10:00:00.000Z",
        closedAt: null,
        openedOccurredAt: null,
        closedOccurredAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
        cancelledAt: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  /*
   * Tip endpoints (Web PLAN 23.1). Both need an Idempotency-Key and accept
   * If-Match; the add returns the tip, the void returns the updated bill.
   */
  http.post(
    `${API_BASE}/v1/bills/:billId/tips`,
    async ({ request, params }) => {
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
        amountKurus?: number;
        method?: string;
      };
      // The backend answers the whole bill with the tip on it.
      return HttpResponse.json(
        {
          id: params.billId,
          status: "OPEN",
          currency: "TRY",
          version: 2,
          items: [],
          tips: [
            {
              id: "tip-new",
              billId: params.billId,
              amountKurus: body.amountKurus ?? 0,
              method: body.method ?? null,
              createdAt: "2026-01-01T11:30:00.000Z",
            },
          ],
          tipTotalKurus: body.amountKurus ?? 0,
        },
        { status: 201 },
      );
    },
  ),
  http.post(
    `${API_BASE}/v1/bills/:billId/tips/:tipId/void`,
    async ({ request, params }) => {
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
        reason?: string;
      };
      return HttpResponse.json({
        id: params.billId,
        tableId: "table-1",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 3,
        items: [],
        subtotalKurus: 0,
        discounts: [],
        discountTotalKurus: 0,
        payments: [],
        tips: [
          {
            id: params.tipId,
            billId: params.billId,
            amountKurus: 500,
            method: "CASH",
            voidedAt: "2026-01-01T11:35:00.000Z",
            voidReason: body.reason ?? null,
          },
        ],
        tipTotalKurus: 0,
        paidTotalKurus: 0,
        changeDueKurus: 0,
        remainingTotalKurus: 0,
        totalKurus: 0,
        vatBreakdown: [],
        openedAt: "2026-01-01T10:00:00.000Z",
        closedAt: null,
        openedOccurredAt: null,
        closedOccurredAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
        cancelledAt: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:35:00.000Z",
      });
    },
  ),
  http.post(`${API_BASE}/v1/bills/:billId/payments`, async ({ request }) => {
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
    return HttpResponse.json(
      {
        id: "bill-1",
        tableId: "table-1",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 2,
        items: [
          {
            id: "item-1",
            productId: "prod-1",
            productName: "Latte",
            unitPriceKurus: 9500,
            vatRatePercent: 10,
            quantity: 2,
            note: null,
            lineTotalKurus: 19000,
          },
        ],
        subtotalKurus: 19000,
        discounts: [],
        discountTotalKurus: 0,
        payments: [
          {
            id: "payment-1",
            method: "CASH",
            amountKurus: 5000,
            tenderedKurus: null,
            changeDueKurus: null,
            terminalReference: null,
            createdByUserId: "user-1",
            createdAt: "2026-01-01T11:00:00.000Z",
            occurredAt: null,
            voidedAt: null,
            voidReason: null,
            voidedByUserId: null,
          },
        ],
        paidTotalKurus: 5000,
        changeDueKurus: 0,
        remainingTotalKurus: 14000,
        totalKurus: 19000,
        vatBreakdown: [],
        openedAt: "2026-01-01T10:00:00.000Z",
        closedAt: null,
        openedOccurredAt: null,
        closedOccurredAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
        cancelledAt: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.post(
    `${API_BASE}/v1/bills/:billId/payments/:paymentId/void`,
    async ({ request }) => {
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
        id: "bill-1",
        tableId: "table-1",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 2,
        items: [
          {
            id: "item-1",
            productId: "prod-1",
            productName: "Latte",
            unitPriceKurus: 9500,
            vatRatePercent: 10,
            quantity: 2,
            note: null,
            lineTotalKurus: 19000,
          },
        ],
        subtotalKurus: 19000,
        discounts: [],
        discountTotalKurus: 0,
        payments: [
          {
            id: "payment-1",
            method: "CASH",
            amountKurus: 5000,
            tenderedKurus: null,
            changeDueKurus: null,
            terminalReference: null,
            createdByUserId: "user-1",
            createdAt: "2026-01-01T10:00:00.000Z",
            occurredAt: null,
            voidedAt: "2026-01-01T11:00:00.000Z",
            voidReason: "Recorded twice",
            voidedByUserId: "user-1",
          },
        ],
        paidTotalKurus: 0,
        changeDueKurus: 0,
        remainingTotalKurus: 19000,
        totalKurus: 19000,
        vatBreakdown: [],
        openedAt: "2026-01-01T10:00:00.000Z",
        closedAt: null,
        openedOccurredAt: null,
        closedOccurredAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
        cancelledAt: null,
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  /*
   * Stock endpoints for the 3.1l hook tests. Requires an Authorization
   * header like the real backend. Deterministic stock data follows
   * `docs/openapi.json`; money stays integer kurus.
   */
  http.post(`${API_BASE}/v1/stock/adjustments`, async ({ request }) => {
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
    const body = (await request.json().catch(() => null)) as
      | {
          mode?: string;
          reason?: string;
          productId?: string;
          quantity?: number;
        }
      | undefined;
    if (
      !body ||
      typeof body.reason !== "string" ||
      body.reason.trim() === "" ||
      (body.mode !== "DELTA" && body.mode !== "COUNT") ||
      typeof body.quantity !== "number"
    ) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid quantity, reason, or Idempotency-Key header.",
          },
        },
        { status: 400 },
      );
    }
    if (body.reason === "tracking-disabled") {
      return HttpResponse.json(
        {
          error: {
            code: "STOCK_TRACKING_DISABLED",
            message: "Product does not have stock tracking enabled.",
          },
        },
        { status: 422 },
      );
    }
    return HttpResponse.json(
      {
        movement: {
          id: "movement-new",
          productId: body.productId || "prod-1",
          type: "ADJUSTMENT",
          quantityDelta: body.quantity,
          balanceAfter: 25,
          reason: body.reason,
          createdAt: "2026-01-01T11:00:00.000Z",
        },
        stockQuantity: 25,
      },
      { status: 201 },
    );
  }),
  http.get(`${API_BASE}/v1/stock/low`, ({ request }) => {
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
          productId: "prod-2",
          productName: "Cappuccino",
          categoryId: null,
          stockQuantity: 2,
          lowStockThreshold: 5,
          shortfall: 3,
        },
        {
          productId: "prod-1",
          productName: "Latte",
          categoryId: null,
          stockQuantity: 0,
          lowStockThreshold: 5,
          shortfall: 5,
        },
      ],
    });
  }),
  http.get(`${API_BASE}/v1/stock/movements`, ({ request }) => {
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
    const url = new URL(request.url);
    const productId = url.searchParams.get("productId") ?? null;
    return HttpResponse.json({
      data: [
        {
          id: "movement-1",
          productId: productId || "prod-1",
          type: "ADJUSTMENT",
          quantityDelta: 10,
          balanceAfter: 20,
          reason: "Morning delivery",
          createdAt: "2026-01-01T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  /*
   * Report endpoints for the 3.1g hook tests. Requires an Authorization
   * header like the real backend. Deterministic daily report data follows
   * `docs/openapi.json`; money stays integer kurus.
   */
  http.get(`${API_BASE}/v1/reports/daily`, ({ request }) => {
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
    const url = new URL(request.url);
    const date = url.searchParams.get("date") ?? "2026-01-01";
    return HttpResponse.json({
      date,
      currency: "TRY",
      totalKurus: 114000,
      billCount: 12,
      billTypeCounts: [
        { billType: "DINE_IN", count: 8 },
        { billType: "TAKEAWAY", count: 3 },
        { billType: "COUNTER", count: 1 },
      ],
      products: [
        {
          productId: "prod-1",
          productName: "Latte",
          quantity: 12,
          totalKurus: 114000,
        },
      ],
    });
  }),
  http.get(`${API_BASE}/v1/reports/range`, ({ request }) => {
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
    const url = new URL(request.url);
    const from = url.searchParams.get("from") ?? "2026-01-01";
    const to = url.searchParams.get("to") ?? "2026-01-31";
    return HttpResponse.json({
      from,
      to,
      grandTotalKurus: 342000,
      grandBillCount: 36,
      paymentMethodTotals: [
        {
          method: "CASH",
          totalKurus: 200000,
          vatKurus: 1818,
          discountKurus: 0,
        },
        {
          method: "CARD",
          totalKurus: 142000,
          vatKurus: 1291,
          discountKurus: 0,
        },
      ],
      billTypeTotals: [
        { billType: "DINE_IN", count: 24 },
        { billType: "TAKEAWAY", count: 9 },
        { billType: "COUNTER", count: 3 },
      ],
      totalVatKurus: 3109,
      totalDiscountKurus: 0,
    });
  }),
  /* Hourly sales (Web PLAN 16.6): 24 hourly buckets plus current table
   * occupancy for the active business. */
  http.get(`${API_BASE}/v1/reports/hourly`, ({ request }) => {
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
    const url = new URL(request.url);
    const date = url.searchParams.get("date") ?? "2026-01-01";
    return HttpResponse.json({
      date,
      timezone: "Europe/Istanbul",
      buckets: [
        {
          hour: 0,
          totalKurus: 0,
          billCount: 0,
          discountTotalKurus: 0,
          vatTotalKurus: 0,
        },
        {
          hour: 1,
          totalKurus: 0,
          billCount: 0,
          discountTotalKurus: 0,
          vatTotalKurus: 0,
        },
        {
          hour: 2,
          totalKurus: 0,
          billCount: 0,
          discountTotalKurus: 0,
          vatTotalKurus: 0,
        },
        {
          hour: 3,
          totalKurus: 0,
          billCount: 0,
          discountTotalKurus: 0,
          vatTotalKurus: 0,
        },
        {
          hour: 4,
          totalKurus: 0,
          billCount: 0,
          discountTotalKurus: 0,
          vatTotalKurus: 0,
        },
        {
          hour: 5,
          totalKurus: 0,
          billCount: 0,
          discountTotalKurus: 0,
          vatTotalKurus: 0,
        },
        {
          hour: 6,
          totalKurus: 4500,
          billCount: 1,
          discountTotalKurus: 0,
          vatTotalKurus: 409,
        },
        {
          hour: 7,
          totalKurus: 12000,
          billCount: 2,
          discountTotalKurus: 0,
          vatTotalKurus: 1091,
        },
        {
          hour: 8,
          totalKurus: 34000,
          billCount: 5,
          discountTotalKurus: 1000,
          vatTotalKurus: 3000,
        },
        {
          hour: 9,
          totalKurus: 58000,
          billCount: 8,
          discountTotalKurus: 2000,
          vatTotalKurus: 5091,
        },
        {
          hour: 10,
          totalKurus: 72000,
          billCount: 10,
          discountTotalKurus: 2500,
          vatTotalKurus: 6364,
        },
        {
          hour: 11,
          totalKurus: 91000,
          billCount: 12,
          discountTotalKurus: 3000,
          vatTotalKurus: 8091,
        },
        {
          hour: 12,
          totalKurus: 134000,
          billCount: 18,
          discountTotalKurus: 4000,
          vatTotalKurus: 11818,
        },
        {
          hour: 13,
          totalKurus: 128000,
          billCount: 17,
          discountTotalKurus: 3800,
          vatTotalKurus: 11273,
        },
        {
          hour: 14,
          totalKurus: 89000,
          billCount: 11,
          discountTotalKurus: 2500,
          vatTotalKurus: 7909,
        },
        {
          hour: 15,
          totalKurus: 67000,
          billCount: 9,
          discountTotalKurus: 2000,
          vatTotalKurus: 5909,
        },
        {
          hour: 16,
          totalKurus: 54000,
          billCount: 7,
          discountTotalKurus: 1500,
          vatTotalKurus: 4773,
        },
        {
          hour: 17,
          totalKurus: 48000,
          billCount: 6,
          discountTotalKurus: 1200,
          vatTotalKurus: 4227,
        },
        {
          hour: 18,
          totalKurus: 39000,
          billCount: 5,
          discountTotalKurus: 1000,
          vatTotalKurus: 3455,
        },
        {
          hour: 19,
          totalKurus: 31000,
          billCount: 4,
          discountTotalKurus: 800,
          vatTotalKurus: 2727,
        },
        {
          hour: 20,
          totalKurus: 22000,
          billCount: 3,
          discountTotalKurus: 500,
          vatTotalKurus: 1955,
        },
        {
          hour: 21,
          totalKurus: 14000,
          billCount: 2,
          discountTotalKurus: 300,
          vatTotalKurus: 1227,
        },
        {
          hour: 22,
          totalKurus: 8000,
          billCount: 1,
          discountTotalKurus: 200,
          vatTotalKurus: 727,
        },
        {
          hour: 23,
          totalKurus: 3000,
          billCount: 1,
          discountTotalKurus: 100,
          vatTotalKurus: 273,
        },
      ],
      tableOccupancy: {
        totalTables: 8,
        occupiedTables: 3,
        freeTables: 5,
      },
    });
  }),
  /* Staff/profile endpoints for the 3.1h hook tests. */
  http.get(`${API_BASE}/v1/stations`, () => HttpResponse.json({ data: [] })),
  http.get(`${API_BASE}/v1/stations`, () => HttpResponse.json({ data: [] })),
  http.get(`${API_BASE}/v1/staff-invites`, ({ request }) => {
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
          id: "invite-1",
          role: "WAITER",
          createdAt: "2026-12-20T10:00:00.000Z",
          expiresAt: "2026-12-27T10:00:00.000Z",
          createdByName: "Ayse Yilmaz",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.delete(`${API_BASE}/v1/staff-invites/:inviteId`, ({ request }) => {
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
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(`${API_BASE}/v1/staff-invites`, async ({ request }) => {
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
    const body = (await request.json().catch(() => ({}))) as { role?: string };
    return HttpResponse.json(
      {
        id: "invite-1",
        code: "CAFE-1234",
        role: body.role ?? "WAITER",
        expiresAt: "2026-01-02T10:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.post(`${API_BASE}/v1/staff-invites/preview`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { code?: string };
    if (!body.code || body.code.length < 20) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INVITE",
            message: "Invalid or expired invite code.",
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json(
      {
        businessName: "Cafe Mavi",
        role: "WAITER",
        expiresAt: "2026-12-31T10:00:00.000Z",
      },
      { status: 200 },
    );
  }),
  http.post(`${API_BASE}/v1/staff-invites/accept`, async ({ request }) => {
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
    const body = (await request.json().catch(() => ({}))) as { code?: string };
    if (!body.code || body.code.length < 20) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INVITE",
            message: "Invalid or expired invite code.",
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json(
      {
        businessId: "business-1",
        businessName: "Cafe Mavi",
        role: "WAITER",
      },
      { status: 201 },
    );
  }),
  http.post(`${API_BASE}/v1/staff-invites/redeem`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      code?: string;
      name?: string;
      email?: string;
      password?: string;
    };
    if (!body.code) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Invite code is required.",
          },
        },
        { status: 400 },
      );
    }
    if (!body.name) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Name is required.",
          },
        },
        { status: 400 },
      );
    }
    if (!body.email) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Email is required.",
          },
        },
        { status: 400 },
      );
    }
    if (!body.password) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Password is required.",
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json(
      {
        id: "staff-2",
        name: body.name,
        email: body.email,
        role: "WAITER",
        isActive: true,
        createdAt: "2026-01-01T10:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.get(`${API_BASE}/v1/staff-members`, ({ request }) => {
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
          id: "staff-1",
          name: "Test Cashier",
          email: "cashier@example.test",
          role: "CASHIER",
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.post(
    `${API_BASE}/v1/staff-members/:staffMemberId/:action`,
    ({ request, params }) => {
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
      if (params.action === "deactivate")
        return new HttpResponse(null, { status: 204 });
      return HttpResponse.json({
        id: params.staffMemberId,
        name: "Test Cashier",
        email: "cashier@example.test",
        role: "CASHIER",
        isActive: true,
        createdAt: "2026-01-01T10:00:00.000Z",
      });
    },
  ),
  http.patch(`${API_BASE}/v1/staff-members/:staffMemberId/role`, () =>
    HttpResponse.json({
      id: "staff-1",
      name: "Test Cashier",
      email: "cashier@example.test",
      role: "WAITER",
      isActive: true,
      createdAt: "2026-01-01T10:00:00.000Z",
    }),
  ),
  http.get(`${API_BASE}/v1/roles`, ({ request }) => {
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
    const builtIn = (role: string, permissions: string[]) => ({
      role,
      permissions,
      enforceWorkingHours: false,
      isCustomized: false,
    });
    return HttpResponse.json({
      builtInRoles: [
        builtIn("MANAGER", ["BILLS_READ", "BILLS_CLOSE"]),
        builtIn("CASHIER", ["BILLS_READ"]),
        builtIn("WAITER", ["TABLES_READ"]),
      ],
      customRoles: [
        {
          id: "role-custom-1",
          name: "Shift lead",
          templateRole: "MANAGER",
          permissions: ["BILLS_READ", "BILLS_CLOSE", "TABLES_READ"],
          enforceWorkingHours: false,
          memberCount: 2,
          pendingInviteCount: 0,
        },
      ],
    });
  }),
  http.post(`${API_BASE}/v1/roles`, async ({ request }) => {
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
    const body = (await request.json()) as {
      name: string;
      templateRole?: string | null;
      permissions?: string[];
      enforceWorkingHours?: boolean;
    };
    return HttpResponse.json(
      {
        id: "role-custom-new",
        name: body.name,
        templateRole: body.templateRole ?? "CASHIER",
        permissions: body.permissions ?? [],
        enforceWorkingHours: body.enforceWorkingHours ?? false,
        memberCount: 0,
        pendingInviteCount: 0,
      },
      { status: 201 },
    );
  }),
  http.patch(`${API_BASE}/v1/roles/:roleId`, async ({ request, params }) => {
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
    const body = (await request.json()) as {
      name?: string;
      permissions?: string[];
      enforceWorkingHours?: boolean;
    };
    return HttpResponse.json({
      id: params.roleId,
      name: body.name ?? "Shift lead",
      templateRole: "MANAGER",
      permissions: body.permissions ?? [],
      enforceWorkingHours: body.enforceWorkingHours ?? false,
      memberCount: 2,
      pendingInviteCount: 0,
    });
  }),
  http.delete(`${API_BASE}/v1/roles/:roleId`, ({ request }) => {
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
    return HttpResponse.json({ deleted: true });
  }),
  http.post(`${API_BASE}/v1/share-codes/export`, async ({ request }) => {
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
    const body = (await request.json()) as { kind: string };
    return HttpResponse.json({
      code: `${body.kind}-v1-EXPORT`,
      kind: body.kind,
      itemCount: 1,
    });
  }),
  http.post(`${API_BASE}/v1/share-codes/preview`, async ({ request }) => {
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
    const body = (await request.json()) as {
      code: string;
      expectedKind: string;
    };
    if (!body.code.includes(body.expectedKind)) {
      return HttpResponse.json(
        {
          error: {
            code: "SHARE_CODE_KIND_MISMATCH",
            message: "The code kind does not match.",
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json({
      kind: body.expectedKind,
      items: [{ name: "Table 1", action: "CREATE" }],
    });
  }),
  http.post(`${API_BASE}/v1/share-codes/import`, async ({ request }) => {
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
      kind: "tables",
      createdCount: 1,
      skippedCount: 0,
      createdParentsCount: 0,
      items: [{ action: "CREATED", name: "Table 1" }],
    });
  }),
  http.get(`${API_BASE}/v1/profile-avatars`, ({ request }) => {
    if (!request.headers.get("Authorization"))
      return HttpResponse.json(
        {
          error: {
            code: "AUTHENTICATION_REQUIRED",
            message: "Authentication is required.",
          },
        },
        { status: 401 },
      );
    return HttpResponse.json({
      data: [{ id: "latte", url: "https://images.example.test/latte.png" }],
      meta: { nextCursor: null, hasMore: false },
    });
  }),
  http.get(`${API_BASE}/v1/owner/profile`, () =>
    HttpResponse.json({
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: null,
      defaultAvatarId: null,
    }),
  ),
  http.patch(`${API_BASE}/v1/owner/profile`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { name?: string };
    return HttpResponse.json({
      name: body.name ?? "Test Owner",
      email: "owner@example.test",
      avatarUrl: null,
      defaultAvatarId: null,
    });
  }),
  http.get(`${API_BASE}/v1/staff/profile`, () =>
    HttpResponse.json({
      name: "Test Cashier",
      email: "cashier@example.test",
      avatarUrl: null,
      defaultAvatarId: null,
    }),
  ),
  http.patch(`${API_BASE}/v1/staff/profile`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { name?: string };
    return HttpResponse.json({
      name: body.name ?? "Test Cashier",
      email: "cashier@example.test",
      avatarUrl: null,
      defaultAvatarId: null,
    });
  }),
  http.put(`${API_BASE}/v1/owner/profile/avatar/default`, () =>
    HttpResponse.json({
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: "https://images.example.test/latte.png",
      defaultAvatarId: "latte",
    }),
  ),
  http.put(`${API_BASE}/v1/staff/profile/avatar/default`, () =>
    HttpResponse.json({
      name: "Test Cashier",
      email: "cashier@example.test",
      avatarUrl: "https://images.example.test/latte.png",
      defaultAvatarId: "latte",
    }),
  ),
  http.put(`${API_BASE}/v1/owner/profile/avatar`, () =>
    HttpResponse.json({
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: "https://images.example.test/upload.png",
      defaultAvatarId: null,
    }),
  ),
  http.put(`${API_BASE}/v1/staff/profile/avatar`, () =>
    HttpResponse.json({
      name: "Test Cashier",
      email: "cashier@example.test",
      avatarUrl: "https://images.example.test/upload.png",
      defaultAvatarId: null,
    }),
  ),
  http.delete(
    `${API_BASE}/v1/owner/profile/avatar`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.delete(
    `${API_BASE}/v1/staff/profile/avatar`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get(`${API_BASE}/v1/owner/staff-profiles/:userId`, () =>
    HttpResponse.json({
      name: "Test Cashier",
      email: "cashier@example.test",
      avatarUrl: null,
      defaultAvatarId: null,
    }),
  ),
  http.post(`${API_BASE}/v1/profile/image-generations`, () =>
    HttpResponse.json(
      {
        previewId: "preview-1",
        previewUrl: "https://images.example.test/preview.png",
        expiresAt: "2026-01-01T10:30:00.000Z",
      },
      { status: 201 },
    ),
  ),
  http.post(`${API_BASE}/v1/profile/avatar/from-preview`, () =>
    HttpResponse.json({
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: "https://images.example.test/preview.png",
      defaultAvatarId: null,
    }),
  ),

  /* QR menu endpoints for the 3.1m hook tests. Requires an Authorization
   * header like the real backend, except the public menu. Deterministic QR
   * menu data follows `docs/openapi.json`. */
  http.get(`${API_BASE}/v1/qr-menus`, ({ request }) => {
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
          id: "qr-1",
          name: "Ana Menü",
          isActive: true,
          menuPath: "/qr-menu/qr-1",
          menuUrl: null,
          qrImageUrl: null,
          qrImageDataUrl:
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          productIds: ["prod-1", "prod-2"],
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
        {
          id: "qr-2",
          name: "Yaz Menüsü",
          isActive: false,
          menuPath: "/qr-menu/qr-2",
          menuUrl: null,
          qrImageUrl: null,
          qrImageDataUrl:
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          productIds: [],
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-02T10:00:00.000Z",
        },
      ],
    });
  }),
  http.post(`${API_BASE}/v1/qr-menus`, async ({ request }) => {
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
    if (!body.name) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "The menu name is required.",
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json(
      {
        id: "qr-new",
        name: body.name,
        isActive: true,
        menuPath: `/qr-menu/${body.name.toLowerCase().replace(/\s+/g, "-")}`,
        menuUrl: null,
        qrImageUrl: null,
        qrImageDataUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        productIds: [],
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-01T10:00:00.000Z",
      },
      { status: 201 },
    );
  }),
  http.get(`${API_BASE}/v1/qr-menus/:qrMenuId`, ({ request, params }) => {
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
    if (String(params.qrMenuId) === "qr-unknown") {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "QR menu not found in this business.",
          },
        },
        { status: 404 },
      );
    }
    return HttpResponse.json({
      id: String(params.qrMenuId),
      name: "Ana Menü",
      isActive: true,
      menuPath: "/qr-menu/qr-1",
      menuUrl: null,
      qrImageUrl: null,
      qrImageDataUrl:
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      productIds: ["prod-1", "prod-2"],
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    });
  }),
  http.patch(
    `${API_BASE}/v1/qr-menus/:qrMenuId`,
    async ({ request, params }) => {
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
      if (String(params.qrMenuId) === "qr-unknown") {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "QR menu not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      const body = (await request.json().catch(() => ({}))) as {
        name?: string;
        isActive?: boolean;
      };
      return HttpResponse.json({
        id: String(params.qrMenuId),
        name: body.name ?? "Ana Menü",
        isActive: body.isActive ?? true,
        menuPath: "/qr-menu/qr-1",
        menuUrl: null,
        qrImageUrl: null,
        qrImageDataUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        productIds: ["prod-1", "prod-2"],
        createdAt: "2026-01-01T10:00:00.000Z",
        updatedAt: "2026-01-02T10:00:00.000Z",
      });
    },
  ),
  http.delete(`${API_BASE}/v1/qr-menus/:qrMenuId`, ({ request, params }) => {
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
    if (String(params.qrMenuId) === "qr-unknown") {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "QR menu not found in this business.",
          },
        },
        { status: 404 },
      );
    }
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(`${API_BASE}/v1/qr-menus/:qrMenuId/qr`, ({ request, params }) => {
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
    if (String(params.qrMenuId) === "qr-unknown") {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "QR menu not found in this business.",
          },
        },
        { status: 404 },
      );
    }
    return HttpResponse.json({
      id: String(params.qrMenuId),
      name: "Ana Menü",
      isActive: true,
      menuPath: "/qr-menu/qr-1",
      menuUrl: null,
      qrImageUrl: null,
      qrImageDataUrl:
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      productIds: ["prod-1", "prod-2"],
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    });
  }),
  http.get(`${API_BASE}/v1/public/qr-menus/:qrMenuId`, ({ params }) => {
    if (String(params.qrMenuId) === "qr-unknown") {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "QR menu not found.",
          },
        },
        { status: 404 },
      );
    }
    return HttpResponse.json(
      {
        id: String(params.qrMenuId),
        name: "Ana Menü",
        categories: [{ id: "cat-1", name: "Sıcak İçecekler" }],
        items: [
          {
            id: "prod-1",
            categoryId: "cat-1",
            categoryName: "Sıcak İçecekler",
            name: "Latte",
            unitPriceKurus: 9500,
            vatRatePercent: 10,
            currency: "TRY",
            imageUrl: null,
          },
        ],
      },
      {
        headers: {
          ETag: `"qr-${String(params.qrMenuId)}-1"`,
        },
      },
    );
  }),
  /*
   * Receipt endpoints for the 3.1n hook tests. Requires an Authorization
   * header like the real backend. Deterministic receipt data follows
   * `docs/openapi.json`; money stays integer kurus. Creation requires an
   * `Idempotency-Key` header (retained for 24 hours by the backend).
   */
  http.post(
    `${API_BASE}/v1/receipts/bills/:billId/receipts`,
    async ({ request, params }) => {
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
      if (!request.headers.get("Idempotency-Key")) {
        return HttpResponse.json(
          {
            error: {
              code: "IDEMPOTENCY_KEY_REUSED",
              message: "The Idempotency-Key header is required.",
            },
          },
          { status: 400 },
        );
      }
      const body = (await request.json().catch(() => ({}))) as {
        kind?: string;
      };
      if (body.kind !== "BILL_SUMMARY" && body.kind !== "PAYMENT_SLIP") {
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "The receipt kind must be BILL_SUMMARY or PAYMENT_SLIP.",
            },
          },
          { status: 400 },
        );
      }
      if (String(params.billId) === "bill-unknown") {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Bill not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      if (String(params.billId) === "bill-open") {
        return HttpResponse.json(
          {
            error: {
              code: "BILL_NOT_FULLY_PAID",
              message: "A payment slip requires a closed, fully paid bill.",
            },
          },
          { status: 409 },
        );
      }
      return HttpResponse.json(
        {
          id: "receipt-1",
          receiptNo: 7,
          kind: body.kind ?? "BILL_SUMMARY",
          snapshot: {
            billId: String(params.billId),
            status: "CLOSED",
            billType: "DINE_IN",
            label: null,
            currency: "TRY",
            subtotalKurus: 19000,
            discountTotalKurus: 1900,
            paidTotalKurus: 19000,
            changeDueKurus: 1000,
            totalKurus: 17100,
            lines: [
              {
                productId: null,
                productName: "Latte",
                unitPriceKurus: 9500,
                vatRatePercent: 10,
                quantity: 2,
                note: null,
                lineTotalKurus: 19000,
              },
            ],
            discounts: [
              {
                id: "discount-1",
                billItemId: null,
                kind: "PERCENT",
                percentBasisPoints: 1000,
                fixedAmountKurus: null,
                appliedAmountKurus: 1900,
                reason: "Loyalty",
                createdByUserId: "user-1",
                createdAt: "2026-01-01T11:00:00.000Z",
              },
            ],
            payments: [
              {
                id: "payment-1",
                method: "CASH",
                amountKurus: 19000,
                tenderedKurus: 20000,
                changeDueKurus: 1000,
                terminalReference: null,
                createdByUserId: "user-1",
                createdAt: "2026-01-01T11:00:00.000Z",
                voidedAt: null,
                voidReason: null,
              },
            ],
            legalProfile: {
              legalName: "Kahve Dükkanı",
              taxOffice: "Vergi Dairesi",
              address: "Cadde Sokak No:1",
              phone: "+90 212 000 0000",
              receiptFooter: "Tesekkurler",
            },
            printedAt: "2026-12-16T18:32:00Z",
          },
          renderedText: null,
          createdByUserId: "user-1",
          printCount: 1,
          reprintedAt: null,
          reprintedByUserId: null,
          createdAt: "2026-01-01T11:00:00.000Z",
          updatedAt: "2026-01-01T11:00:00.000Z",
        },
        { status: 200 },
      );
    },
  ),
  http.get(`${API_BASE}/v1/receipts/bills/:billId/receipts`, ({ request }) => {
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
          id: "receipt-1",
          receiptNo: 7,
          kind: "BILL_SUMMARY",
          snapshot: {
            billId: "bill-1",
            status: "CLOSED",
            billType: "DINE_IN",
            label: null,
            currency: "TRY",
            subtotalKurus: 19000,
            discountTotalKurus: 0,
            paidTotalKurus: 19000,
            changeDueKurus: 0,
            totalKurus: 19000,
            lines: [
              {
                productId: null,
                productName: "Latte",
                unitPriceKurus: 9500,
                vatRatePercent: 10,
                quantity: 2,
                note: null,
                lineTotalKurus: 19000,
              },
            ],
            discounts: [],
            payments: [
              {
                id: "payment-1",
                method: "CASH",
                amountKurus: 19000,
                tenderedKurus: 20000,
                changeDueKurus: 1000,
                terminalReference: null,
                createdByUserId: "user-1",
                createdAt: "2026-01-01T11:00:00.000Z",
                voidedAt: null,
                voidReason: null,
              },
            ],
            legalProfile: null,
            printedAt: "2026-01-01T11:00:00.000Z",
          },
          renderedText: null,
          createdByUserId: "user-1",
          printCount: 1,
          reprintedAt: null,
          reprintedByUserId: null,
          createdAt: "2026-01-01T11:00:00.000Z",
          updatedAt: "2026-01-01T11:00:00.000Z",
        },
      ],
      total: 1,
    });
  }),
  http.get(`${API_BASE}/v1/receipts/:receiptId`, ({ request, params }) => {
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
    if (String(params.receiptId) === "receipt-unknown") {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Receipt not found in this business.",
          },
        },
        { status: 404 },
      );
    }
    return HttpResponse.json({
      id: String(params.receiptId),
      receiptNo: 7,
      kind: "BILL_SUMMARY",
      snapshot: {
        billId: "bill-1",
        status: "CLOSED",
        billType: "DINE_IN",
        label: null,
        currency: "TRY",
        subtotalKurus: 19000,
        discountTotalKurus: 0,
        paidTotalKurus: 19000,
        changeDueKurus: 0,
        totalKurus: 19000,
        lines: [],
        discounts: [],
        payments: [],
        legalProfile: null,
        printedAt: "2026-01-01T11:00:00.000Z",
      },
      renderedText: null,
      createdByUserId: "user-1",
      printCount: 1,
      reprintedAt: null,
      reprintedByUserId: null,
      createdAt: "2026-01-01T11:00:00.000Z",
      updatedAt: "2026-01-01T11:00:00.000Z",
    });
  }),
  http.post(
    `${API_BASE}/v1/receipts/:receiptId/reprint`,
    ({ request, params }) => {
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
      if (String(params.receiptId) === "receipt-unknown") {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Receipt not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json({
        id: String(params.receiptId),
        receiptNo: 7,
        kind: "BILL_SUMMARY",
        snapshot: {
          billId: "bill-1",
          status: "CLOSED",
          billType: "DINE_IN",
          label: null,
          currency: "TRY",
          subtotalKurus: 19000,
          discountTotalKurus: 0,
          paidTotalKurus: 19000,
          changeDueKurus: 0,
          totalKurus: 19000,
          lines: [],
          discounts: [],
          payments: [],
          legalProfile: null,
          printedAt: "2026-01-01T11:00:00.000Z",
        },
        renderedText: null,
        createdByUserId: "user-1",
        printCount: 2,
        reprintedAt: "2026-01-01T12:00:00.000Z",
        reprintedByUserId: "user-1",
        createdAt: "2026-01-01T11:00:00.000Z",
        updatedAt: "2026-01-01T12:00:00.000Z",
      });
    },
  ),
  /*
   * Fiscal endpoints for the 3.1n hook tests. `POST /v1/bills/{billId}/fiscal`
   * answers 503 FEATURE_DISABLED until backend Phase 13.0 configures an ÖKC
   * vendor adapter. `POST /v1/bills/{billId}/fiscal-records` requires an
   * `Idempotency-Key` header.
   */
  http.post(`${API_BASE}/v1/bills/:billId/fiscal`, ({ request, params }) => {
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
    if (String(params.billId) === "bill-open") {
      return HttpResponse.json(
        {
          error: {
            code: "BILL_NOT_CLOSED",
            message: "Fiscal sale data requires a closed bill.",
          },
        },
        { status: 409 },
      );
    }
    // No ÖKC adapter configured yet: the real backend answers 503 here.
    return HttpResponse.json(
      {
        error: {
          code: "FEATURE_DISABLED",
          message: "Fiscal document vendor is not configured.",
        },
      },
      { status: 503 },
    );
  }),
  http.post(
    `${API_BASE}/v1/bills/:billId/fiscal-records`,
    async ({ request, params }) => {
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
      if (!request.headers.get("Idempotency-Key")) {
        return HttpResponse.json(
          {
            error: {
              code: "IDEMPOTENCY_KEY_REUSED",
              message: "The Idempotency-Key header is required.",
            },
          },
          { status: 400 },
        );
      }
      const body = (await request.json().catch(() => ({}))) as {
        status?: string;
      };
      if (String(params.billId) === "bill-open") {
        return HttpResponse.json(
          {
            error: {
              code: "BILL_NOT_CLOSED",
              message: "A fiscal record requires a closed bill.",
            },
          },
          { status: 409 },
        );
      }
      if (body.status !== "OK" && body.status !== "FAILED") {
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "The fiscal status must be OK or FAILED.",
            },
          },
          { status: 400 },
        );
      }
      return HttpResponse.json(
        {
          id: "fiscal-record-1",
          billId: String(params.billId),
          vendorKey: "ingenico",
          deviceSerial: "ING-2026-0001",
          fiscalReceiptNo: "0042",
          zNo: "0015",
          issuedAt: "2026-12-17T00:15:00.000Z",
          status: body.status ?? "OK",
        },
        { status: 201 },
      );
    },
  ),
  /*
   * Invoice / e-Document endpoints for the 3.1o hook tests. Requires an
   * Authorization header like the real backend. Deterministic invoice data
   * follows `docs/openapi.json`; money stays integer kurus. Creation and
   * retry require an `Idempotency-Key` header (retained for 24 hours by
   * the backend). Both answer `503 FEATURE_DISABLED` until backend Phase
   * 14.0 configures an e-Document integrator.
   */
  http.post(
    `${API_BASE}/v1/bills/:billId/invoices`,
    async ({ request, params }) => {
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
      if (!request.headers.get("Idempotency-Key")) {
        return HttpResponse.json(
          {
            error: {
              code: "IDEMPOTENCY_KEY_REUSED",
              message: "The Idempotency-Key header is required.",
            },
          },
          { status: 400 },
        );
      }
      const body = (await request.json().catch(() => ({}))) as {
        buyer?: {
          name?: string;
          email?: string | null;
          address?: string | null;
        };
        documentType?: string;
      };
      if (
        !body.buyer ||
        typeof body.buyer.name !== "string" ||
        body.buyer.name.length === 0 ||
        body.buyer.name.length > 200
      ) {
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "The buyer name is required (1-200 characters).",
            },
          },
          { status: 400 },
        );
      }
      if (String(params.billId) === "bill-unknown") {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Bill not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      if (String(params.billId) === "bill-open") {
        return HttpResponse.json(
          {
            error: {
              code: "BILL_NOT_CLOSED",
              message: "An invoice request requires a closed bill.",
            },
          },
          { status: 409 },
        );
      }
      if (String(params.billId) === "bill-already-invoiced") {
        return HttpResponse.json(
          {
            error: {
              code: "INVOICE_REQUEST_ALREADY_EXISTS",
              message:
                "An active or accepted invoice request already exists for this bill.",
            },
          },
          { status: 409 },
        );
      }
      if (String(params.billId) === "bill-unavailable") {
        return HttpResponse.json(
          {
            error: {
              code: "FEATURE_DISABLED",
              message: "The e-Document integrator is not configured.",
            },
          },
          { status: 503 },
        );
      }
      return HttpResponse.json(
        {
          id: "invoice-1",
          billId: String(params.billId),
          documentType: body.documentType ?? "E_ARCHIVE",
          status: "QUEUED",
          buyer: {
            name: body.buyer.name,
            email: body.buyer.email ?? null,
            address: body.buyer.address ?? null,
          },
          providerReference: null,
          documentUrl: null,
          issuedAt: null,
          testMarking: null,
          errorCode: null,
          errorMessage: null,
          attempts: 1,
          sentAt: null,
          acceptedAt: null,
          failedAt: null,
          retriedAt: null,
          createdByUserId: "user-1",
          retriedByUserId: null,
          createdAt: "2026-01-01T11:00:00.000Z",
          updatedAt: "2026-01-01T11:00:00.000Z",
        },
        { status: 202 },
      );
    },
  ),
  http.get(`${API_BASE}/v1/bills/:billId/invoices`, ({ request, params }) => {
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
    if (String(params.billId) === "bill-unknown") {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Bill not found in this business.",
          },
        },
        { status: 404 },
      );
    }
    return HttpResponse.json({
      data: [
        {
          id: "invoice-1",
          billId: String(params.billId),
          documentType: "E_ARCHIVE",
          status: "QUEUED",
          buyer: { name: "Ayse Yilmaz", email: null, address: null },
          providerReference: null,
          documentUrl: null,
          issuedAt: null,
          testMarking: null,
          errorCode: null,
          errorMessage: null,
          attempts: 1,
          sentAt: null,
          acceptedAt: null,
          failedAt: null,
          retriedAt: null,
          createdByUserId: "user-1",
          retriedByUserId: null,
          createdAt: "2026-01-01T11:00:00.000Z",
          updatedAt: "2026-01-01T11:00:00.000Z",
        },
      ],
    });
  }),
  http.get(
    `${API_BASE}/v1/bills/:billId/invoices/:invoiceId`,
    ({ request, params }) => {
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
      if (String(params.billId) === "bill-unknown") {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Bill not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      if (String(params.invoiceId) === "invoice-unknown") {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Invoice request not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json({
        id: String(params.invoiceId),
        billId: String(params.billId),
        documentType: "E_ARCHIVE",
        status: "QUEUED",
        buyer: { name: "Ayse Yilmaz", email: null, address: null },
        providerReference: null,
        documentUrl: null,
        issuedAt: null,
        testMarking: null,
        errorCode: null,
        errorMessage: null,
        attempts: 1,
        sentAt: null,
        acceptedAt: null,
        failedAt: null,
        retriedAt: null,
        createdByUserId: "user-1",
        retriedByUserId: null,
        createdAt: "2026-01-01T11:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      });
    },
  ),
  http.post(
    `${API_BASE}/v1/bills/:billId/invoices/:invoiceId/retry`,
    async ({ request, params }) => {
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
      if (!request.headers.get("Idempotency-Key")) {
        return HttpResponse.json(
          {
            error: {
              code: "IDEMPOTENCY_KEY_REUSED",
              message: "The Idempotency-Key header is required.",
            },
          },
          { status: 400 },
        );
      }
      if (String(params.invoiceId) === "invoice-unknown") {
        return HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Invoice request not found in this business.",
            },
          },
          { status: 404 },
        );
      }
      if (String(params.invoiceId) === "invoice-not-retryable") {
        return HttpResponse.json(
          {
            error: {
              code: "INVOICE_NOT_RETRYABLE",
              message: "Only a FAILED invoice request can be retried.",
            },
          },
          { status: 409 },
        );
      }
      if (String(params.billId) === "bill-unavailable") {
        return HttpResponse.json(
          {
            error: {
              code: "FEATURE_DISABLED",
              message: "The e-Document integrator is not configured.",
            },
          },
          { status: 503 },
        );
      }
      return HttpResponse.json(
        {
          id: String(params.invoiceId),
          billId: String(params.billId),
          documentType: "E_ARCHIVE",
          status: "QUEUED",
          buyer: { name: "Ayse Yilmaz", email: null, address: null },
          providerReference: null,
          documentUrl: null,
          issuedAt: null,
          testMarking: null,
          errorCode: null,
          errorMessage: null,
          attempts: 2,
          sentAt: null,
          acceptedAt: null,
          failedAt: null,
          retriedAt: "2026-01-01T11:05:00.000Z",
          createdByUserId: "user-1",
          retriedByUserId: "user-1",
          createdAt: "2026-01-01T11:00:00.000Z",
          updatedAt: "2026-01-01T11:05:00.000Z",
        },
        { status: 202 },
      );
    },
  ),

  http.get("http://localhost:3000/v1/admin/businesses", ({ request }) => {
    const authHeader = request.headers.get("authorization");
    if (!authHeader) {
      return HttpResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Missing token." } },
        { status: 401 },
      );
    }

    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const cursor = url.searchParams.get("cursor");

    const allBusinesses = [
      {
        businessId: "biz-1",
        businessName: "Cafe Mavi",
        status: "ACTIVE",
        closedAt: null,
        members: [
          {
            userId: "u-1",
            userName: "Ayse Yilmaz",
            userEmail: "owner@cafemavi.com",
            role: "OWNER",
            isActive: true,
          },
          {
            userId: "u-2",
            userName: "Mehmet Demir",
            userEmail: "waiter@cafemavi.com",
            role: "WAITER",
            isActive: false,
          },
        ],
      },
      {
        businessId: "biz-2",
        businessName: "Roast House",
        status: "PENDING_PAYMENT",
        closedAt: null,
        members: [
          {
            userId: "u-3",
            userName: "Can Kaya",
            userEmail: "can@roasthouse.com",
            role: "OWNER",
            isActive: true,
          },
        ],
      },
      {
        businessId: "biz-3",
        businessName: "Closed Bistro",
        status: "CANCELLED",
        closedAt: "2026-01-15T10:30:00.000Z",
        members: [],
      },
    ];

    const filtered = status
      ? allBusinesses.filter((b) => b.status === status)
      : allBusinesses;

    if (!status && !cursor) {
      return HttpResponse.json({
        data: filtered.slice(0, 2),
        meta: { nextCursor: "cursor-page-2", hasMore: true },
      });
    }

    if (!status && cursor === "cursor-page-2") {
      return HttpResponse.json({
        data: filtered.slice(2),
        meta: { nextCursor: null, hasMore: false },
      });
    }

    return HttpResponse.json({
      data: filtered,
      meta: { nextCursor: null, hasMore: false },
    });
  }),

  http.get(
    "http://localhost:3000/v1/admin/businesses/:businessId",
    ({ params, request }) => {
      const authHeader = request.headers.get("authorization");
      if (!authHeader) {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Missing token." } },
          { status: 401 },
        );
      }

      if (String(params.businessId) === "business-unknown") {
        return HttpResponse.json(
          { error: { code: "NOT_FOUND", message: "Business not found." } },
          { status: 404 },
        );
      }

      if (String(params.businessId) === "biz-3") {
        return HttpResponse.json({
          businessId: "biz-3",
          businessName: "Closed Bistro",
          status: "CANCELLED",
          closedAt: "2026-01-15T10:30:00.000Z",
          members: [],
        });
      }

      return HttpResponse.json({
        businessId: String(params.businessId),
        businessName: "Cafe Mavi",
        status: "ACTIVE",
        closedAt: null,
        members: [
          {
            userId: "u-1",
            userName: "Ayse Yilmaz",
            userEmail: "owner@cafemavi.com",
            role: "OWNER",
            isActive: true,
          },
          {
            userId: "u-2",
            userName: "Mehmet Demir",
            userEmail: "waiter@cafemavi.com",
            role: "WAITER",
            isActive: false,
          },
        ],
      });
    },
  ),

  http.post(
    "http://localhost:3000/v1/admin/businesses/:businessId/close",
    ({ params, request }) => {
      if (!request.headers.get("authorization")) {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Missing token." } },
          { status: 401 },
        );
      }
      return HttpResponse.json({
        businessId: String(params.businessId),
        businessName: "Cafe Mavi",
        status: "ACTIVE",
        closedAt: "2026-12-18T10:30:00.000Z",
        members: [],
      });
    },
  ),

  http.post(
    "http://localhost:3000/v1/admin/businesses/:businessId/reopen",
    ({ params, request }) => {
      if (!request.headers.get("authorization")) {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Missing token." } },
          { status: 401 },
        );
      }
      return HttpResponse.json({
        businessId: String(params.businessId),
        businessName: "Closed Bistro",
        status: "ACTIVE",
        closedAt: null,
        members: [],
      });
    },
  ),

  http.post(
    "http://localhost:3000/v1/admin/businesses/:businessId/users",
    ({ request }) => {
      if (!request.headers.get("authorization")) {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Missing token." } },
          { status: 401 },
        );
      }
      return HttpResponse.json(
        { userId: "u-created", temporaryPassword: "Temp-Only-123!" },
        { status: 201 },
      );
    },
  ),

  http.delete("http://localhost:3000/v1/admin/users/:userId", ({ request }) => {
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Missing token." } },
        { status: 401 },
      );
    }
    return HttpResponse.json({ success: true });
  }),

  http.get(
    "http://localhost:3000/v1/admin/businesses/:businessId/subscriptions",
    ({ params, request }) => {
      if (!request.headers.get("authorization")) {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Missing token." } },
          { status: 401 },
        );
      }
      const cursor = new URL(request.url).searchParams.get("cursor");
      return HttpResponse.json({
        data: cursor
          ? [
              {
                id: "sub-history-2",
                source: "MANUAL",
                status: "CANCELLED",
                planCode: "manual",
                currentPeriodEnd: "2027-01-15T10:30:00.000Z",
                createdAt: "2026-12-18T11:00:00.000Z",
              },
            ]
          : [
              {
                id: "sub-history-1",
                source: "MANUAL",
                status: "ACTIVE",
                planCode: "manual",
                currentPeriodEnd: "2027-02-15T10:30:00.000Z",
                createdAt: "2026-12-18T10:30:00.000Z",
              },
            ],
        meta: cursor
          ? { nextCursor: null, hasMore: false }
          : { nextCursor: "history-page-2", hasMore: true },
        businessId: String(params.businessId),
      });
    },
  ),

  http.post(
    "http://localhost:3000/v1/admin/businesses/:businessId/subscriptions/:action",
    ({ params, request }) => {
      if (!request.headers.get("authorization")) {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Missing token." } },
          { status: 401 },
        );
      }
      return HttpResponse.json({
        id: `sub-${String(params.action)}`,
        source: "MANUAL",
        status:
          String(params.action) === "revoke" ||
          String(params.action) === "cancel"
            ? "CANCELLED"
            : "ACTIVE",
        planCode: "manual",
        currentPeriodEnd: "2027-02-15T10:30:00.000Z",
        createdAt: "2026-12-18T10:30:00.000Z",
      });
    },
  ),

  http.post(
    "http://localhost:3000/v1/admin/businesses/:businessId/subscription/cancel",
    ({ request }) => {
      if (!request.headers.get("authorization")) {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Missing token." } },
          { status: 401 },
        );
      }
      return HttpResponse.json({
        id: "sub-cancel",
        source: "MANUAL",
        status: "CANCELLED",
        planCode: "manual",
        currentPeriodEnd: "2027-02-15T10:30:00.000Z",
        createdAt: "2026-12-18T10:30:00.000Z",
      });
    },
  ),

  http.get("http://localhost:3000/v1/notifications", () =>
    HttpResponse.json({
      data: [],
      meta: { nextCursor: null, hasMore: false },
      unreadCount: 0,
    }),
  ),
  http.get(
    "http://localhost:3000/v1/admin/businesses/:businessId/notifications",
    () =>
      HttpResponse.json({
        data: [],
        meta: { nextCursor: null, hasMore: false },
      }),
  ),
  http.get("http://localhost:3000/v1/order-settings", () =>
    HttpResponse.json({ autoAcceptOrders: true, updatedAt: null }),
  ),
  http.get("http://localhost:3000/v1/work-sessions/me", () =>
    HttpResponse.json({
      timeTrackingEnabled: false,
      outsideWorkingHours: false,
      shiftNotStarted: false,
      current: null,
      totals: { todaySeconds: 0, weekSeconds: 0, monthSeconds: 0 },
    }),
  ),
  http.get("http://localhost:3000/v1/table-requests", ({ request }) => {
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(
        {
          error: { code: "AUTHENTICATION_REQUIRED", message: "Missing token." },
        },
        { status: 401 },
      );
    }
    const status = new URL(request.url).searchParams.get("status");
    const requestRow = {
      id: "request-1",
      tableId: "table-1",
      billId: "bill-1",
      type: "SERVICE",
      status: status ?? "PENDING",
      note: "Water, please",
      items: null,
      createdByUserId: "user-1",
      handledByUserId: null,
      rejectionReason: null,
      version: 1,
      createdAt: "2026-12-19T10:00:00.000Z",
      acceptedAt: null,
      completedAt: null,
      rejectedAt: null,
      cancelledAt: null,
    };
    return HttpResponse.json({
      data: [requestRow],
      meta: { nextCursor: null, hasMore: false },
    });
  }),

  http.post("http://localhost:3000/v1/table-requests", async ({ request }) => {
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(
        {
          error: { code: "AUTHENTICATION_REQUIRED", message: "Missing token." },
        },
        { status: 401 },
      );
    }
    const body = (await request.json()) as {
      type?: string;
      tableId?: string;
      note?: string;
    };
    return HttpResponse.json(
      {
        id: "request-created",
        tableId: body.tableId,
        billId: null,
        type: body.type ?? "SERVICE",
        status: "PENDING",
        note: body.note ?? null,
        items: null,
        createdByUserId: "user-1",
        handledByUserId: null,
        rejectionReason: null,
        version: 1,
        createdAt: "2026-12-19T10:00:00.000Z",
        acceptedAt: null,
        completedAt: null,
        rejectedAt: null,
        cancelledAt: null,
      },
      { status: 201 },
    );
  }),

  http.post(
    "http://localhost:3000/v1/table-requests/:requestId/:action",
    ({ request, params }) => {
      if (!request.headers.get("authorization")) {
        return HttpResponse.json(
          {
            error: {
              code: "AUTHENTICATION_REQUIRED",
              message: "Missing token.",
            },
          },
          { status: 401 },
        );
      }
      const action = String(params.action);
      return HttpResponse.json({
        id: String(params.requestId),
        tableId: "table-1",
        billId: "bill-1",
        type: "SERVICE",
        status:
          action === "accept"
            ? "ACCEPTED"
            : action === "complete"
              ? "COMPLETED"
              : action === "reject"
                ? "REJECTED"
                : "CANCELLED",
        note: "Water, please",
        items: null,
        createdByUserId: "user-1",
        handledByUserId: "user-1",
        rejectionReason: action === "reject" ? "Busy" : null,
        version: 2,
        createdAt: "2026-12-19T10:00:00.000Z",
        acceptedAt: null,
        completedAt: null,
        rejectedAt: null,
        cancelledAt: null,
      });
    },
  ),

  /*
   * Permissions endpoints for the 16.1 hook tests. Requires an Authorization
   * header like the real backend. Deterministic permission data follows
   * `docs/openapi.json`. Role updates echo the requested permissions and
   * flip `isCustomized` to true; working-hours updates echo the request.
   * Unknown members answer 404, the owner member answers 409, and anyone
   * other than the owner answers 403.
   */

  http.get(`${API_BASE}/v1/permissions/catalog`, ({ request }) => {
    if (!request.headers.get("Authorization")) {
      return HttpResponse.json(
        {
          error: { code: "AUTHENTICATION_REQUIRED", message: "Missing token." },
        },
        { status: 401 },
      );
    }
    return HttpResponse.json({
      permissions: [
        {
          key: "TABLES_READ",
          group: "Tables",
          description: "Open and view tables.",
        },
        {
          key: "TABLES_WRITE",
          group: "Tables",
          description: "Create, move and close tables.",
        },
        {
          key: "CATALOG_READ",
          group: "Catalog",
          description: "View products and categories.",
        },
        {
          key: "CATALOG_WRITE",
          group: "Catalog",
          description: "Create, edit and activate products.",
        },
        {
          key: "STOCK_READ",
          group: "Stock",
          description: "View stock quantities and movements.",
        },
        {
          key: "STOCK_ADJUST",
          group: "Stock",
          description: "Adjust stock quantities.",
        },
        {
          key: "QR_MENUS_READ",
          group: "QR Menus",
          description: "View QR menus.",
        },
        {
          key: "QR_MENUS_WRITE",
          group: "QR Menus",
          description: "Create and publish QR menus.",
        },
        {
          key: "BILLS_READ",
          group: "Bills",
          description: "Open and view bills.",
        },
        { key: "BILLS_OPEN", group: "Bills", description: "Open new bills." },
        {
          key: "BILLS_ADD_ITEMS",
          group: "Bills",
          description: "Add items to bills.",
        },
        {
          key: "BILLS_REMOVE_ITEMS",
          group: "Bills",
          description: "Remove items from bills.",
        },
        {
          key: "BILLS_SEND_KITCHEN",
          group: "Bills",
          description: "Send bills to the kitchen.",
        },
        {
          key: "BILLS_MOVE",
          group: "Bills",
          description: "Move bills between tables.",
        },
        { key: "BILLS_MERGE", group: "Bills", description: "Merge bills." },
        {
          key: "BILLS_DISCOUNT",
          group: "Bills",
          description: "Apply bill and line discounts.",
        },
        {
          key: "BILLS_PAYMENT",
          group: "Bills",
          description: "Record payments.",
        },
        {
          key: "BILLS_VOID_PAYMENT",
          group: "Bills",
          description: "Void payments.",
        },
        { key: "BILLS_CLOSE", group: "Bills", description: "Close bills." },
        { key: "BILLS_CANCEL", group: "Bills", description: "Cancel bills." },
        {
          key: "RECEIPTS_READ",
          group: "Receipts",
          description: "View and print receipts.",
        },
        {
          key: "RECEIPTS_CREATE",
          group: "Receipts",
          description: "Create receipts.",
        },
        {
          key: "RECEIPTS_REPRINT",
          group: "Receipts",
          description: "Reprint receipts.",
        },
        {
          key: "FISCAL_READ",
          group: "Fiscal",
          description: "View fiscal records.",
        },
        {
          key: "FISCAL_WRITE",
          group: "Fiscal",
          description: "Record fiscal results.",
        },
        {
          key: "INVOICES_READ",
          group: "Invoices",
          description: "View invoice requests.",
        },
        {
          key: "INVOICES_WRITE",
          group: "Invoices",
          description: "Request invoices.",
        },
        {
          key: "TABLE_REQUESTS_READ",
          group: "Table Requests",
          description: "View table requests.",
        },
        {
          key: "TABLE_REQUESTS_CREATE",
          group: "Table Requests",
          description: "Create table requests.",
        },
        {
          key: "TABLE_REQUESTS_HANDLE",
          group: "Table Requests",
          description: "Accept, complete and reject table requests.",
        },
        {
          key: "REPORTS_READ",
          group: "Reports",
          description: "View business reports.",
        },
      ],
      defaults: {},
    });
  }),
  http.get(`${API_BASE}/v1/permissions/roles`, ({ request }) => {
    if (!request.headers.get("Authorization")) {
      return HttpResponse.json(
        {
          error: { code: "AUTHENTICATION_REQUIRED", message: "Missing token." },
        },
        { status: 401 },
      );
    }
    return HttpResponse.json({
      customRoles: [],
      builtInRoles: [
        {
          role: "CASHIER",
          permissions: permissionsState.cashier.permissions,
          enforceWorkingHours: permissionsState.cashier.enforceWorkingHours,
          isCustomized: permissionsState.cashier.isCustomized,
        },
        {
          role: "WAITER",
          permissions: permissionsState.waiter.permissions,
          enforceWorkingHours: permissionsState.waiter.enforceWorkingHours,
          isCustomized: permissionsState.waiter.isCustomized,
        },
      ],
    });
  }),
  http.put(
    `${API_BASE}/v1/permissions/roles/:role`,
    async ({ request, params }) => {
      if (!request.headers.get("Authorization")) {
        return HttpResponse.json(
          {
            error: {
              code: "AUTHENTICATION_REQUIRED",
              message: "Missing token.",
            },
          },
          { status: 401 },
        );
      }
      const roleParam = String(params.role).toUpperCase();
      const roleKey = roleParam === "CASHIER" ? "cashier" : "waiter";
      const body = (await request.json().catch(() => ({}))) as {
        permissions?: string[];
        enforceWorkingHours?: boolean;
      };
      permissionsState[roleKey].permissions = body.permissions ?? [];
      permissionsState[roleKey].enforceWorkingHours =
        body.enforceWorkingHours ?? false;
      permissionsState[roleKey].isCustomized = true;
      return HttpResponse.json({
        role: roleParam,
        permissions: permissionsState[roleKey].permissions,
        enforceWorkingHours: permissionsState[roleKey].enforceWorkingHours,
        isCustomized: true,
      });
    },
  ),
  http.get(`${API_BASE}/v1/permissions/working-hours`, ({ request }) => {
    if (!request.headers.get("Authorization")) {
      return HttpResponse.json(
        {
          error: { code: "AUTHENTICATION_REQUIRED", message: "Missing token." },
        },
        { status: 401 },
      );
    }
    return HttpResponse.json({
      enabled: permissionsState.workingHours.enabled,
      startTime: permissionsState.workingHours.startTime,
      endTime: permissionsState.workingHours.endTime,
      daysOfWeek: permissionsState.workingHours.daysOfWeek,
      timezone: permissionsState.workingHours.timezone,
    });
  }),
  http.put(`${API_BASE}/v1/permissions/working-hours`, async ({ request }) => {
    if (!request.headers.get("Authorization")) {
      return HttpResponse.json(
        {
          error: { code: "AUTHENTICATION_REQUIRED", message: "Missing token." },
        },
        { status: 401 },
      );
    }
    const body = (await request.json().catch(() => ({}))) as {
      enabled?: boolean;
      startTime?: string | null;
      endTime?: string | null;
      daysOfWeek?: number[];
    };
    permissionsState.workingHours.enabled = body.enabled ?? false;
    permissionsState.workingHours.startTime = body.startTime ?? null;
    permissionsState.workingHours.endTime = body.endTime ?? null;
    permissionsState.workingHours.daysOfWeek = body.daysOfWeek ?? [];
    return HttpResponse.json({
      enabled: permissionsState.workingHours.enabled,
      startTime: permissionsState.workingHours.startTime,
      endTime: permissionsState.workingHours.endTime,
      daysOfWeek: permissionsState.workingHours.daysOfWeek,
      timezone: permissionsState.workingHours.timezone,
    });
  }),
  http.patch(
    `${API_BASE}/v1/staff-members/:staffMemberId/permissions`,
    async ({ request, params }) => {
      if (!request.headers.get("Authorization")) {
        return HttpResponse.json(
          {
            error: {
              code: "AUTHENTICATION_REQUIRED",
              message: "Missing token.",
            },
          },
          { status: 401 },
        );
      }
      if (String(params.staffMemberId) === "staff-owner") {
        return HttpResponse.json(
          {
            error: {
              code: "CONFLICT",
              message: "The business owner cannot be overridden.",
            },
          },
          { status: 409 },
        );
      }
      if (String(params.staffMemberId) === "staff-unknown") {
        return HttpResponse.json(
          { error: { code: "NOT_FOUND", message: "Staff member not found." } },
          { status: 404 },
        );
      }
      const body = (await request.json().catch(() => ({}))) as {
        permissionsOverride?: string[] | null;
        bypassWorkingHours?: boolean;
      };
      return HttpResponse.json({
        memberId: String(params.staffMemberId),
        userId: "user-2",
        role: "WAITER",
        permissionsOverride: body.permissionsOverride ?? null,
        effectivePermissions: body.permissionsOverride ?? ["BILLS_READ"],
        bypassWorkingHours: body.bypassWorkingHours ?? false,
      });
    },
  ),
];
