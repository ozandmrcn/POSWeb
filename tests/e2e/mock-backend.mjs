/*
 * Minimal mock backend for Playwright auth e2e (Web PLAN 3.3).
 *
 * Why this exists: the /api/auth/* route handlers run on the Next server,
 * so browser-side MSW cannot intercept the backend calls they make. This
 * dependency-free node:http server therefore stands in for the real
 * backend during e2e only: Playwright's webServer config starts it and
 * points NEXT_PUBLIC_API_URL at it (see playwright.config.ts), so the
 * real route handlers, cookie handling and browser client all run for
 * real against it. It implements exactly the auth surface 3.3 touches —
 * register (token-less 201, duplicate 409), login (401/429, stripped by
 * the handler), refresh (rotating, reuse rejects) and logout (204), plus
 * me and an empty plans list — with in-memory state only. Refresh tokens
 * are issued as `mock-refresh-<n>` so specs can assert they never appear
 * in response bodies. The 401 message carries a `[mock-backend]` marker
 * so a UI that leaks raw backend text fails loudly.
 */
import { createServer } from "node:http";
import { createFloor, permissionsOf, ROLE_PERMISSIONS } from "./mock-floor.mjs";

/** A UUIDv7 like the backend's line ids: the web reads the time from it. */
function timeOrderedId(number) {
  const time = Date.now().toString(16).padStart(12, "0");
  return `${time.slice(0, 8)}-${time.slice(8)}-7000-8000-${String(number).padStart(12, "0")}`;
}

const port = Number(process.env.MOCK_BACKEND_PORT ?? 3199);

const roles = new Map();
const BUILTIN_ROLES = [
  {
    id: "role-owner",
    name: "Owner",
    isBuiltin: true,
    permissions: null,
    enforceWorkingHours: false,
  },
  {
    id: "role-cashier",
    name: "Cashier",
    isBuiltin: true,
    permissions: null,
    enforceWorkingHours: false,
  },
  {
    id: "role-waiter",
    name: "Waiter",
    isBuiltin: true,
    permissions: null,
    enforceWorkingHours: false,
  },
];
function customRoleBody(role) {
  return {
    id: role.id,
    name: role.name,
    templateRole: role.templateRole ?? "CASHIER",
    permissions: role.permissions,
    enforceWorkingHours: role.enforceWorkingHours,
    memberCount: 0,
    pendingInviteCount: 0,
  };
}
function seedRoles(businessId) {
  if (roles.has(businessId)) return;
  roles.set(businessId, new Map());
  for (const r of BUILTIN_ROLES) {
    roles.get(businessId).set(r.id, { ...r, businessId });
  }
}
const users = new Map();
const sessions = new Map();
const accessIndex = new Map();
// Unused staff invites by code; a redeemed code is removed.
const staffInvites = new Map();
const printStations = new Map();
const printDevices = new Map();
const printRoutes = new Map();
const printJobs = [];
const printSettings = new Map();
let sequence = 0;

// Seeded active business + owner for two-client POS realtime e2e (Web PLAN 5.4).
const E2E_BUSINESS_ID = "business-e2e";
users.set("realtime@demo.cafe", {
  id: "user-e2e-owner",
  name: "Realtime Owner",
  email: "realtime@demo.cafe",
  password: "Demo!2345",
  userRole: "OWNER",
  businessId: E2E_BUSINESS_ID,
  businessName: "Realtime Cafe",
  businessStatus: "ACTIVE",
});

const e2eTables = [
  {
    id: "table-1",
    name: "Table 1",
    seats: 4,
    isActive: true,
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-01-01T09:00:00.000Z",
  },
  {
    id: "table-2",
    name: "Table 2",
    seats: 2,
    isActive: true,
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-01-01T09:00:00.000Z",
  },
];

const e2eBills = new Map([
  [
    "bill-e2e-closed-1",
    {
      id: "bill-e2e-closed-1",
      businessId: "biz-e2e-1",
      tableId: "table-1",
      billType: "DINE_IN",
      status: "CLOSED",
      paymentMethod: "CASH",
      openedByUserId: "u-1",
      currency: "TRY",
      version: 2,
      items: [
        {
          id: "item-e2e-1",
          productId: "product-e2e-coffee",
          productName: "QR coffee",
          unitPriceKurus: 1000,
          vatRatePercent: 10,
          station: "BAR",
          quantity: 2,
          note: null,
          lineTotalKurus: 2000,
        },
      ],
      subtotalKurus: 2000,
      discounts: [
        {
          id: "discount-e2e-1",
          billItemId: null,
          kind: "FIXED",
          percentBasisPoints: null,
          fixedAmountKurus: 200,
          appliedAmountKurus: 200,
          reason: "Loyalty",
          createdByUserId: "u-1",
          createdAt: "2026-01-01T10:30:00.000Z",
        },
      ],
      discountTotalKurus: 200,
      payments: [
        {
          id: "payment-e2e-1",
          method: "CASH",
          amountKurus: 1800,
          tenderedKurus: 2000,
          changeDueKurus: 200,
          unappliedPaymentKurus: 0,
          terminalReference: null,
          createdByUserId: "u-1",
          createdAt: "2026-01-01T11:00:00.000Z",
          occurredAt: null,
          voidedAt: null,
          voidReason: null,
          voidedByUserId: null,
        },
      ],
      paidTotalKurus: 1800,
      changeDueKurus: 200,
      remainingTotalKurus: 0,
      totalKurus: 1800,
      unappliedPaymentKurus: 0,
      vatBreakdown: [
        { vatRatePercent: 10, grossKurus: 1800, vatKurus: 164, netKurus: 1636 },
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
  [
    "bill-e2e-closed-2",
    {
      id: "bill-e2e-closed-2",
      businessId: "biz-e2e-1",
      tableId: "table-2",
      billType: "TAKEAWAY",
      status: "CLOSED",
      paymentMethod: "CARD",
      openedByUserId: "u-1",
      currency: "TRY",
      version: 1,
      items: [
        {
          id: "item-e2e-2",
          productId: "product-e2e-coffee",
          productName: "QR coffee",
          unitPriceKurus: 1000,
          vatRatePercent: 10,
          station: "BAR",
          quantity: 1,
          note: null,
          lineTotalKurus: 1000,
        },
      ],
      subtotalKurus: 1000,
      discounts: [],
      discountTotalKurus: 0,
      payments: [
        {
          id: "payment-e2e-2",
          method: "CARD",
          amountKurus: 1000,
          tenderedKurus: null,
          changeDueKurus: 0,
          unappliedPaymentKurus: 0,
          terminalReference: "TERM-123",
          createdByUserId: "u-1",
          createdAt: "2026-01-02T09:05:00.000Z",
          occurredAt: null,
          voidedAt: null,
          voidReason: null,
          voidedByUserId: null,
        },
      ],
      paidTotalKurus: 1000,
      changeDueKurus: 0,
      remainingTotalKurus: 0,
      totalKurus: 1000,
      unappliedPaymentKurus: 0,
      vatBreakdown: [
        { vatRatePercent: 10, grossKurus: 1000, vatKurus: 91, netKurus: 909 },
      ],
      openedAt: "2026-01-02T08:30:00.000Z",
      closedAt: "2026-01-02T09:05:00.000Z",
      openedOccurredAt: null,
      closedOccurredAt: "2026-01-02T09:05:00.000Z",
      cancellationReason: null,
      cancelledByUserId: null,
      cancelledAt: null,
      createdAt: "2026-01-02T08:30:00.000Z",
      updatedAt: "2026-01-02T09:05:00.000Z",
    },
  ],
  [
    "bill-e2e-cancelled-1",
    {
      id: "bill-e2e-cancelled-1",
      businessId: "biz-e2e-1",
      tableId: "table-1",
      billType: "DINE_IN",
      status: "CANCELLED",
      paymentMethod: null,
      currency: "TRY",
      version: 1,
      items: [
        {
          id: "item-e2e-3",
          productId: "product-e2e-coffee",
          productName: "QR coffee",
          unitPriceKurus: 1000,
          vatRatePercent: 10,
          station: "BAR",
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
      unappliedPaymentKurus: 0,
      vatBreakdown: [],
      openedAt: "2026-01-03T12:00:00.000Z",
      closedAt: null,
      openedOccurredAt: null,
      closedOccurredAt: null,
      cancellationReason: "Customer left",
      cancelledByUserId: "u-1",
      cancelledAt: "2026-01-03T12:30:00.000Z",
      createdAt: "2026-01-03T12:00:00.000Z",
      updatedAt: "2026-01-03T12:30:00.000Z",
    },
  ],
]);
// Web PLAN 25.3: enough closed bills to exercise the 20-row history page
// and the "Load more" append. Built from the seeded closed bill so every
// field the UI reads is present; dates sit outside the 2026-06 range used
// by the from/to filter test.
for (let index = 0; index < 30; index += 1) {
  const id = `bill-e2e-paged-${index + 1}`;
  if (e2eBills.has(id)) continue;
  const total = 50000 + index * 1000;
  e2eBills.set(id, {
    ...e2eBills.get("bill-e2e-closed-1"),
    id,
    tableId: index % 2 === 0 ? "table-1" : "table-2",
    subtotalKurus: total,
    totalKurus: total,
    paidTotalKurus: total,
    changeDueKurus: 0,
    remainingTotalKurus: 0,
    discountTotalKurus: 0,
    openedAt: "2025-03-01T10:00:00.000Z",
    closedAt: new Date(
      Date.UTC(2025, 2, 1, 12, 0, 0) + index * 3600_000,
    ).toISOString(),
    version: 1,
  });
}
const e2eInvoiceRequests = new Map();
const e2eReceipts = new Map([
  [
    "receipt-e2e-1",
    {
      id: "receipt-e2e-1",
      receiptNo: 1,
      kind: "BILL_SUMMARY",
      snapshot: {
        billId: "bill-e2e-closed-1",
        status: "CLOSED",
        billType: "DINE_IN",
        label: null,
        currency: "TRY",
        subtotalKurus: 2000,
        discountTotalKurus: 200,
        paidTotalKurus: 1800,
        changeDueKurus: 200,
        totalKurus: 1800,
        lines: [
          {
            productId: "product-e2e-coffee",
            productName: "QR coffee",
            unitPriceKurus: 1000,
            vatRatePercent: 10,
            station: "BAR",
            quantity: 2,
            note: null,
            lineTotalKurus: 2000,
          },
        ],
        discounts: [
          {
            id: "discount-e2e-1",
            billItemId: null,
            kind: "FIXED",
            percentBasisPoints: null,
            fixedAmountKurus: 200,
            appliedAmountKurus: 200,
            reason: "Loyalty",
            createdByUserId: "u-1",
            createdAt: "2026-01-01T10:30:00.000Z",
          },
        ],
        payments: [
          {
            id: "payment-e2e-1",
            method: "CASH",
            amountKurus: 1800,
            tenderedKurus: 2000,
            changeDueKurus: 200,
            terminalReference: null,
            createdByUserId: "u-1",
            createdAt: "2026-01-01T11:00:00.000Z",
            voidedAt: null,
            voidReason: null,
          },
        ],
        legalProfile: null,
        printedAt: "2026-01-01T11:00:00.000Z",
      },
      renderedText: "=== receipt text ===",
      createdByUserId: "u-1",
      printCount: 1,
      reprintedAt: null,
      reprintedByUserId: null,
      createdAt: "2026-01-01T11:00:00.000Z",
      updatedAt: "2026-01-01T11:00:00.000Z",
    },
  ],
  [
    "receipt-e2e-2",
    {
      id: "receipt-e2e-2",
      receiptNo: 2,
      kind: "BILL_SUMMARY",
      snapshot: {
        billId: "bill-e2e-closed-2",
        status: "CLOSED",
        billType: "TAKEAWAY",
        label: null,
        currency: "TRY",
        subtotalKurus: 1000,
        discountTotalKurus: 0,
        paidTotalKurus: 1000,
        changeDueKurus: 0,
        totalKurus: 1000,
        lines: [
          {
            productId: "product-e2e-coffee",
            productName: "QR coffee",
            unitPriceKurus: 1000,
            vatRatePercent: 10,
            station: "BAR",
            quantity: 1,
            note: null,
            lineTotalKurus: 1000,
          },
        ],
        discounts: [],
        payments: [
          {
            id: "payment-e2e-2",
            method: "CARD",
            amountKurus: 1000,
            tenderedKurus: null,
            changeDueKurus: 0,
            terminalReference: "TERM-123",
            createdByUserId: "u-1",
            createdAt: "2026-01-02T09:05:00.000Z",
            voidedAt: null,
            voidReason: null,
          },
        ],
        legalProfile: null,
        printedAt: "2026-01-02T09:05:00.000Z",
      },
      renderedText: "=== receipt text ===",
      createdByUserId: "u-1",
      printCount: 1,
      reprintedAt: null,
      reprintedByUserId: null,
      createdAt: "2026-01-02T09:05:00.000Z",
      updatedAt: "2026-01-02T09:05:00.000Z",
    },
  ],
]);
const e2eQrMenus = new Map();
const e2eProducts = [
  {
    id: "product-e2e-coffee",
    categoryId: null,
    station: "BAR",
    name: "QR coffee",
    unitPriceKurus: 1000,
    vatRatePercent: 10,
    currency: "TRY",
    isActive: true,
    barcodes: ["8690000000012"],
    imageUrl: null,
    trackStock: false,
    stockQuantity: 0,
    lowStockThreshold: null,
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-01-01T09:00:00.000Z",
  },
];
const e2eCategories = [
  { id: "category-e2e-hot", name: "Hot drinks" },
  { id: "category-e2e-dessert", name: "Desserts" },
].map((category) => ({
  ...category,
  station: "NONE",
  isActive: true,
  createdAt: "2026-01-01T09:00:00.000Z",
  updatedAt: "2026-01-01T09:00:00.000Z",
}));
for (const [id, name, unitPriceKurus, categoryId, barcode] of [
  ["product-e2e-tea", "Turkish tea", 5200, "category-e2e-hot", "8690000000029"],
  ["product-e2e-salep", "Salep", 14000, "category-e2e-hot", "8690000000036"],
  [
    "product-e2e-cake",
    "Chocolate cake with hazelnut",
    19200,
    "category-e2e-dessert",
    "8690000000043",
  ],
]) {
  e2eProducts.push({
    ...e2eProducts[0],
    id,
    name,
    unitPriceKurus,
    categoryId,
    barcodes: [barcode],
  });
}
const e2eQrImageDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const e2ePublicQrMenu = {
  id: "public-1",
  name: "Guest menu",
  categories: [{ id: "category-hot", name: "Hot drinks" }],
  items: [
    {
      id: "public-coffee",
      categoryId: "category-hot",
      categoryName: "Hot drinks",
      name: "Live coffee",
      unitPriceKurus: 1250,
      vatRatePercent: 10,
      currency: "TRY",
      imageUrl: null,
    },
  ],
};
const wsClients = new Map();

function pushWsPacket(client, packet) {
  client.queue.push(packet);
  if (client.pendingPoll) {
    const { response } = client.pendingPoll;
    client.pendingPoll = null;
    const payload = client.queue.join("\x1e");
    client.queue.length = 0;
    response.writeHead(200, { "Content-Type": "text/plain; charset=UTF-8" });
    response.end(payload);
  }
}

function broadcastBillUpdated(businessId, bill, previousTableId = null) {
  broadcast(businessId, "bill.updated", { bill, previousTableId });
}

function broadcast(businessId, event, payload) {
  const packet = `42/ws,${JSON.stringify([event, payload])}`;
  for (const client of wsClients.values()) {
    if (client.businessId === businessId && client.nsConnected) {
      pushWsPacket(client, packet);
    }
  }
}

/** True when `If-Match` was sent and no longer names the bill's version. */
function staleVersion(request, bill) {
  const sent = request.headers["if-match"];
  return Boolean(sent) && Number(sent.replace(/\D/g, "")) !== bill.version;
}

function requireAuth(request, response) {
  const authorization = request.headers.authorization ?? "";
  const accessToken = authorization.replace(/^Bearer\s+/i, "");
  const sessionId = accessIndex.get(accessToken);
  const session = sessionId ? sessions.get(sessionId) : undefined;
  if (!session) {
    sendError(
      response,
      401,
      "AUTHENTICATION_REQUIRED",
      "Authentication is required.",
    );
    return null;
  }
  const user = users.get(session.email);
  return { sessionId, session, user };
}

function nextTokenPair(sessionId, user = null) {
  sequence += 1;
  const businessId = user?.businessId ?? null;
  return {
    accessToken: `mock-access-${sequence}`,
    refreshToken: `mock-refresh-${sequence}`,
    sessionId,
    expiresIn: 900,
    activeBusinessId: businessId,
    businesses: businessId
      ? [
          {
            id: businessId,
            name: user.businessName,
            role: user.userRole,
            status: user.businessStatus,
          },
        ]
      : [],
  };
}

function applyCors(request, response) {
  const origin = request.headers.origin ?? "";
  // The e2e web app origin only; server-side handler calls need no CORS.
  const allowed = /^http:\/\/localhost:\d+$/.test(origin)
    ? origin
    : "http://localhost:3001";
  response.setHeader("Access-Control-Allow-Origin", allowed);
  response.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  response.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Idempotency-Key, If-Match, X-Request-Id",
  );
  response.setHeader(
    "Access-Control-Expose-Headers",
    "Retry-After, X-Request-Id",
  );
}

function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    ...headers,
  });
  response.end(JSON.stringify(body));
}

function sendError(response, status, code, message, headers = {}) {
  sendJson(response, status, { error: { code, message } }, headers);
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

const floor = createFloor({
  users,
  bills: e2eBills,
  requireAuth,
  readJson,
  sendJson,
  sendError,
  broadcast,
});

const server = createServer(async (request, response) => {
  applyCors(request, response);
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  if (path === "/health" && request.method === "GET") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (await floor.handle(request, response, path, url)) return;

  if (path === "/v1/health" && request.method === "GET") {
    sendJson(response, 200, { status: "ok" });
    return;
  }

  if (path === "/v1/billing/plans" && request.method === "GET") {
    // Out of 3.3 scope; an empty list keeps the pricing page quiet.
    sendJson(response, 200, []);
    return;
  }

  const publicQrMatch = path.match(/^\/v1\/public\/qr-menus\/([^/]+)$/);
  if (publicQrMatch && request.method === "GET") {
    if (publicQrMatch[1] === "rate-limited") {
      sendError(response, 429, "RATE_LIMITED", "Too many requests.", {
        "Retry-After": "30",
      });
      return;
    }
    if (publicQrMatch[1] !== e2ePublicQrMenu.id) {
      sendError(response, 404, "NOT_FOUND", "QR menu not found.");
      return;
    }
    const etag = '"public-qr-v1"';
    if (request.headers["if-none-match"] === etag) {
      response.writeHead(304, { ETag: etag });
      response.end();
      return;
    }
    sendJson(response, 200, e2ePublicQrMenu, { ETag: etag });
    return;
  }

  if (path === "/v1/auth/register" && request.method === "POST") {
    const body = await readJson(request);
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const name = String(body.name ?? "").trim();
    if (!email || !name || typeof body.password !== "string") {
      sendError(
        response,
        400,
        "VALIDATION_FAILED",
        "Missing registration fields.",
      );
      return;
    }
    if (users.has(email)) {
      sendError(
        response,
        409,
        "REGISTRATION_REJECTED",
        "Registration could not be completed.",
      );
      return;
    }
    sequence += 1;
    const user = {
      id: `user-${sequence}`,
      name,
      email,
      password: body.password,
    };
    users.set(email, user);
    sendJson(response, 201, {
      user: { id: user.id, name: user.name, email: user.email },
    });
    return;
  }

  if (path === "/v1/auth/login" && request.method === "POST") {
    const body = await readJson(request);
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    if (email === "ratelimited@example.test") {
      sendError(response, 429, "RATE_LIMITED", "Too many attempts.", {
        "Retry-After": "30",
      });
      return;
    }
    floor.ensureUser(email);
    const user = users.get(email);
    if (!user || user.password !== body.password) {
      sendError(
        response,
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password. [mock-backend]",
      );
      return;
    }
    sequence += 1;
    const sessionId = `session-${sequence}`;
    const tokens = nextTokenPair(sessionId, user);
    sessions.set(sessionId, { email, currentRefresh: tokens.refreshToken });
    accessIndex.set(tokens.accessToken, sessionId);
    sendJson(response, 200, tokens);
    return;
  }

  if (path === "/v1/auth/refresh" && request.method === "POST") {
    const body = await readJson(request);
    let matched = null;
    for (const [sessionId, session] of sessions) {
      if (session.currentRefresh === body.refreshToken) {
        matched = [sessionId, session];
      }
    }
    if (!matched) {
      sendError(
        response,
        401,
        "INVALID_REFRESH_TOKEN",
        "Invalid, expired or reused refresh token.",
      );
      return;
    }
    const [sessionId, session] = matched;
    const user = users.get(session.email);
    const tokens = nextTokenPair(sessionId, user);
    session.currentRefresh = tokens.refreshToken;
    accessIndex.set(tokens.accessToken, sessionId);
    sendJson(response, 200, tokens);
    return;
  }

  if (path === "/v1/auth/logout" && request.method === "POST") {
    const body = await readJson(request);
    for (const [sessionId, session] of sessions) {
      if (session.currentRefresh === body.refreshToken) {
        sessions.delete(sessionId);
      }
    }
    response.writeHead(204);
    response.end();
    return;
  }

  if (path === "/v1/auth/me" && request.method === "GET") {
    const authorization = request.headers.authorization ?? "";
    const accessToken = authorization.replace(/^Bearer\s+/i, "");
    const sessionId = accessIndex.get(accessToken);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session) {
      sendError(
        response,
        401,
        "AUTHENTICATION_REQUIRED",
        "Authentication is required.",
      );
      return;
    }
    const user = users.get(session.email);
    sendJson(response, 200, {
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userRole: user.userRole ?? null,
      businessId: user.businessId ?? null,
      businessName: user.businessName ?? null,
      businessStatus: user.businessStatus ?? null,
      accessEndsAt: null,
      activeSessionId: sessionId,
      avatarUrl: null,
      defaultAvatarId: null,
      permissions: permissionsOf(user),
    });
    return;
  }

  if (path === "/v1/reports/daily" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const date = url.searchParams.get("date");
    if (!date) {
      sendError(
        response,
        400,
        "VALIDATION_FAILED",
        "A report date is required.",
      );
      return;
    }
    sendJson(response, 200, {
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
          productId: "product-e2e-coffee",
          productName: "QR coffee",
          quantity: 12,
          totalKurus: 114000,
        },
      ],
    });
    return;
  }

  if (path === "/v1/reports/range" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if (!from || !to) {
      sendError(
        response,
        400,
        "VALIDATION_FAILED",
        "A report range is required.",
      );
      return;
    }
    sendJson(response, 200, {
      from,
      to,
      grandTotalKurus: 342000,
      grandBillCount: 36,
      totalVatKurus: 3109,
      totalDiscountKurus: 200,
      paymentMethodTotals: [
        {
          method: "CASH",
          totalKurus: 171000,
          vatKurus: 1555,
          discountKurus: 100,
        },
        {
          method: "CARD",
          totalKurus: 100000,
          vatKurus: 900,
          discountKurus: 50,
        },
        {
          method: "MEAL_VOUCHER",
          totalKurus: 50000,
          vatKurus: 454,
          discountKurus: 50,
        },
        { method: "OTHER", totalKurus: 21000, vatKurus: 200, discountKurus: 0 },
      ],
      billTypeTotals: [
        { billType: "DINE_IN", count: 24 },
        { billType: "TAKEAWAY", count: 9 },
        { billType: "COUNTER", count: 3 },
      ],
    });
    return;
  }

  if (path === "/v1/reports/hourly" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const date = url.searchParams.get("date");
    if (!date) {
      sendError(
        response,
        400,
        "VALIDATION_FAILED",
        "A report date is required.",
      );
      return;
    }
    sendJson(response, 200, {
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
      minuteBuckets: [
        { hour: 6, minute: 5, totalKurus: 1200, billCount: 1 },
        { hour: 7, minute: 14, totalKurus: 4500, billCount: 2 },
        { hour: 8, minute: 30, totalKurus: 9800, billCount: 3 },
        { hour: 9, minute: 12, totalKurus: 15000, billCount: 4 },
        { hour: 10, minute: 7, totalKurus: 22000, billCount: 5 },
        { hour: 11, minute: 45, totalKurus: 31000, billCount: 6 },
        { hour: 12, minute: 20, totalKurus: 45000, billCount: 7 },
        { hour: 12, minute: 58, totalKurus: 26000, billCount: 4 },
      ],
      tableOccupancy: {
        totalTables: 8,
        occupiedTables: 3,
        freeTables: 5,
      },
    });
    return;
  }

  if (path === "/v1/businesses" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const { user } = auth;
    sendJson(response, 200, {
      data: user.businessId
        ? [
            {
              id: user.businessId,
              name: user.businessName,
              role: user.userRole,
              status: user.businessStatus,
              accessEndsAt: null,
            },
          ]
        : [],
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  // Web PLAN 26.3: custom roles (test-only mock support).
  if (path === "/v1/roles" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const bid = auth.user.businessId;
    seedRoles(bid);
    sendJson(response, 200, {
      builtInRoles: ["MANAGER", "CASHIER", "WAITER"].map((role) => ({
        role,
        permissions: ROLE_PERMISSIONS[role] ?? [],
        enforceWorkingHours: false,
        isCustomized: false,
      })),
      customRoles: [...roles.get(bid).values()]
        .filter((r) => !r.isBuiltin)
        .map((r) => customRoleBody(r)),
    });
    return;
  }
  if (path === "/v1/roles" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const bid = auth.user.businessId;
    seedRoles(bid);
    const role = {
      id: `role-custom-${Date.now()}`,
      businessId: bid,
      name: body.name,
      isBuiltin: false,
      templateRole: body.templateRole ?? "CASHIER",
      permissions: body.permissions ?? [],
      enforceWorkingHours: body.enforceWorkingHours ?? false,
    };
    roles.get(bid).set(role.id, role);
    sendJson(response, 201, customRoleBody(role));
    return;
  }
  const roleMatch = path.match(/^\/v1\/roles\/([^/]+)$/);
  if (roleMatch && request.method === "PATCH") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const bid = auth.user.businessId;
    seedRoles(bid);
    const r = roles.get(bid)?.get(roleMatch[1]);
    if (!r) {
      sendError(response, 404, "NOT_FOUND", "Role not found.");
      return;
    }
    const body = await readJson(request);
    if (typeof body.name === "string") r.name = body.name;
    if (Array.isArray(body.permissions)) r.permissions = body.permissions;
    if (typeof body.enforceWorkingHours === "boolean")
      r.enforceWorkingHours = body.enforceWorkingHours;
    sendJson(response, 200, customRoleBody(r));
    return;
  }
  if (roleMatch && request.method === "DELETE") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const bid = auth.user.businessId;
    seedRoles(bid);
    const r = roles.get(bid)?.get(roleMatch[1]);
    if (!r) {
      sendError(response, 404, "NOT_FOUND", "Role not found.");
      return;
    }
    const inUse = [...users.values()].some(
      (u) => u.businessId === bid && u.customRoleId === roleMatch[1],
    );
    if (inUse) {
      sendError(response, 409, "CONFLICT", "Role in use.");
      return;
    }
    roles.get(bid).delete(roleMatch[1]);
    sendJson(response, 200, { deleted: true });
    return;
  }

  if (path === "/v1/staff-members" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, {
      data: [...users.values()]
        .filter((user) => user.businessId === auth.user.businessId)
        .map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.userRole,
          customRoleId: user.customRoleId ?? null,
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
        })),
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  // Phase 21 cloud printing & stations mock routes
  if (path === "/v1/printers/status" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const bid = auth.user.businessId;
    const devices = [...printDevices.values()]
      .filter((d) => d.businessId === bid)
      .map((d) => ({ ...d, online: d.online ?? true }));
    const deviceById = new Map(devices.map((d) => [d.id, d]));
    const stations = [...printStations.values()]
      .filter((s) => s.businessId === bid && !s.archivedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => {
        const route = printRoutes.get(s.id) ?? null;
        const dev = route ? deviceById.get(route.deviceId) : null;
        const ready = Boolean(
          route &&
          dev &&
          dev.online &&
          dev.printers.some((p) => p.name === route.printerName),
        );
        return {
          stationId: s.id,
          name: s.name,
          isReceiptStation: s.isReceiptStation,
          route: route
            ? { deviceId: route.deviceId, printerName: route.printerName }
            : null,
          ready,
        };
      });
    sendJson(response, 200, { devices, stations });
    return;
  }

  if (path === "/v1/stations" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const bid = auth.user.businessId;
    const includeArchived = url.searchParams.get("includeArchived") === "true";
    const data = [...printStations.values()]
      .filter((s) => s.businessId === bid && (includeArchived || !s.archivedAt))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    sendJson(response, 200, { data });
    return;
  }

  if (path === "/v1/stations" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    sequence += 1;
    const now = new Date().toISOString();
    const id = `station-${sequence}`;
    const bid = auth.user.businessId;
    if (body.isReceiptStation) {
      for (const s of printStations.values()) {
        if (s.businessId === bid) s.isReceiptStation = false;
      }
    }
    const existingCount = [...printStations.values()].filter(
      (s) => s.businessId === bid && !s.archivedAt,
    ).length;
    const station = {
      id,
      businessId: bid,
      name: String(body.name ?? "Station").trim(),
      sortOrder: existingCount,
      isReceiptStation: Boolean(body.isReceiptStation),
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    printStations.set(id, station);
    sendJson(response, 201, station);
    return;
  }

  if (path === "/v1/stations/order" && request.method === "PUT") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const ids = Array.isArray(body.stationIds) ? body.stationIds : [];
    ids.forEach((id, index) => {
      const s = printStations.get(id);
      if (s && s.businessId === auth.user.businessId) s.sortOrder = index;
    });
    const data = [...printStations.values()]
      .filter((s) => s.businessId === auth.user.businessId && !s.archivedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    sendJson(response, 200, { data });
    return;
  }

  const stationRouteMatch = /^\/v1\/stations\/([^/]+)\/route$/.exec(path);
  if (stationRouteMatch && request.method === "PUT") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const stationId = stationRouteMatch[1];
    const body = await readJson(request);
    const route = {
      stationId,
      deviceId: body.deviceId,
      printerName: body.printerName,
      paperWidth: body.paperWidth ?? 80,
      copies: body.copies ?? 1,
      updatedAt: new Date().toISOString(),
    };
    printRoutes.set(stationId, route);
    sendJson(response, 200, route);
    return;
  }
  if (stationRouteMatch && request.method === "DELETE") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    printRoutes.delete(stationRouteMatch[1]);
    response.writeHead(204);
    response.end();
    return;
  }

  const stationTestPrintMatch = /^\/v1\/stations\/([^/]+)\/test-print$/.exec(
    path,
  );
  if (stationTestPrintMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const st = printStations.get(stationTestPrintMatch[1]);
    if (!st) {
      sendError(response, 404, "NOT_FOUND", "Station not found.");
      return;
    }
    sequence += 1;
    const route = printRoutes.get(st.id) ?? null;
    const job = {
      id: `job-${sequence}`,
      businessId: auth.user.businessId,
      stationId: st.id,
      stationName: st.name,
      deviceId: route?.deviceId ?? null,
      printerName: route?.printerName ?? null,
      paperWidth: route?.paperWidth ?? 80,
      copies: route?.copies ?? 1,
      kind: "TEST",
      status: route ? "QUEUED" : "UNROUTED",
      billId: null,
      receiptId: null,
      payload: null,
      attempts: 0,
      errorCode: null,
      reprintOfId: null,
      late: false,
      createdAt: new Date().toISOString(),
      deliveredAt: null,
      printedAt: null,
    };
    printJobs.unshift(job);
    sendJson(response, 201, job);
    return;
  }

  const stationProductsMatch = /^\/v1\/stations\/([^/]+)\/products$/.exec(path);
  if (stationProductsMatch && request.method === "PUT") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    sendJson(response, 200, {
      stationId: stationProductsMatch[1],
      categoryIds: body.categoryIds ?? [],
      productIds: body.productIds ?? [],
    });
    return;
  }

  const stationIdMatch = /^\/v1\/stations\/([^/]+)$/.exec(path);
  if (stationIdMatch && request.method === "PATCH") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const st = printStations.get(stationIdMatch[1]);
    if (!st || st.businessId !== auth.user.businessId) {
      sendError(response, 404, "NOT_FOUND", "Station not found.");
      return;
    }
    const body = await readJson(request);
    if (typeof body.name === "string") st.name = body.name.trim();
    if (typeof body.isReceiptStation === "boolean") {
      if (body.isReceiptStation) {
        for (const s of printStations.values()) {
          if (s.businessId === auth.user.businessId) s.isReceiptStation = false;
        }
      }
      st.isReceiptStation = body.isReceiptStation;
    }
    st.updatedAt = new Date().toISOString();
    sendJson(response, 200, st);
    return;
  }
  if (stationIdMatch && request.method === "DELETE") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const st = printStations.get(stationIdMatch[1]);
    if (st && st.businessId === auth.user.businessId) {
      st.archivedAt = new Date().toISOString();
    }
    response.writeHead(204);
    response.end();
    return;
  }

  if (path === "/v1/print-devices" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const data = [...printDevices.values()].filter(
      (d) => d.businessId === auth.user.businessId,
    );
    sendJson(response, 200, { data });
    return;
  }
  if (path === "/v1/print-devices" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    sequence += 1;
    const id = `device-${sequence}`;
    const device = {
      id,
      businessId: auth.user.businessId,
      name: String(body.name ?? "POS PC").trim(),
      platform: String(body.platform ?? "windows"),
      appVersion: String(body.appVersion ?? "1.0.0"),
      printers: [{ name: "EPSON TM-T20III", isDefault: true }],
      createdAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      online: true,
    };
    printDevices.set(id, device);
    sendJson(response, 201, {
      deviceId: id,
      deviceSecret: `mock-secret-${String(sequence).padStart(16, "0")}`,
    });
    return;
  }
  const deviceIdMatch = /^\/v1\/print-devices\/([^/]+)$/.exec(path);
  if (deviceIdMatch && request.method === "PATCH") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const dev = printDevices.get(deviceIdMatch[1]);
    if (!dev) {
      sendError(response, 404, "NOT_FOUND", "Device not found.");
      return;
    }
    const body = await readJson(request);
    if (typeof body.name === "string") dev.name = body.name.trim();
    sendJson(response, 200, dev);
    return;
  }
  if (deviceIdMatch && request.method === "DELETE") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    printDevices.delete(deviceIdMatch[1]);
    for (const [stId, r] of printRoutes.entries()) {
      if (r.deviceId === deviceIdMatch[1]) printRoutes.delete(stId);
    }
    response.writeHead(204);
    response.end();
    return;
  }

  if (path === "/v1/print-settings" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const current = printSettings.get(auth.user.businessId) ?? {
      autoSendToKitchen: false,
      updatedAt: null,
    };
    sendJson(response, 200, current);
    return;
  }
  if (path === "/v1/print-settings" && request.method === "PATCH") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const next = {
      autoSendToKitchen: Boolean(body.autoSendToKitchen),
      updatedAt: new Date().toISOString(),
    };
    printSettings.set(auth.user.businessId, next);
    sendJson(response, 200, next);
    return;
  }

  if (path === "/v1/print-jobs" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const statusFilter = url.searchParams.get("status");
    const stationFilter = url.searchParams.get("stationId");
    const billFilter = url.searchParams.get("billId");
    const data = printJobs.filter((j) => {
      if (j.businessId !== auth.user.businessId) return false;
      if (statusFilter && j.status !== statusFilter) return false;
      if (stationFilter && j.stationId !== stationFilter) return false;
      if (billFilter && j.billId !== billFilter) return false;
      return true;
    });
    sendJson(response, 200, {
      data,
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  const reprintJobMatch = /^\/v1\/print-jobs\/([^/]+)\/reprint$/.exec(path);
  if (reprintJobMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const original = printJobs.find((j) => j.id === reprintJobMatch[1]);
    if (!original) {
      sendError(response, 404, "NOT_FOUND", "Print job not found.");
      return;
    }
    sequence += 1;
    const copy = {
      ...original,
      id: `job-${sequence}`,
      status: "QUEUED",
      reprintOfId: original.id,
      createdAt: new Date().toISOString(),
      deliveredAt: null,
      printedAt: null,
    };
    printJobs.unshift(copy);
    sendJson(response, 201, copy);
    return;
  }

  if (path === "/v1/staff-invites" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    if (auth.user.userRole !== "OWNER") {
      sendError(response, 403, "FORBIDDEN", "Only an owner can list invites.");
      return;
    }
    const items = [];
    for (const [, invite] of staffInvites.entries()) {
      if (invite.businessId === auth.user.businessId) {
        items.push({
          id: invite.id,
          role: invite.role,
          createdAt: invite.createdAt,
          expiresAt: invite.expiresAt,
          createdByName: invite.createdByName ?? auth.user.name ?? "Owner",
        });
      }
    }
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    sendJson(response, 200, {
      data: items,
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  const revokeInviteMatch = /^\/v1\/staff-invites\/([^/]+)$/.exec(path);
  if (revokeInviteMatch && request.method === "DELETE") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    if (auth.user.userRole !== "OWNER") {
      sendError(
        response,
        403,
        "FORBIDDEN",
        "Only an owner can cancel invites.",
      );
      return;
    }
    const targetId = revokeInviteMatch[1];
    let foundCode = null;
    for (const [code, invite] of staffInvites.entries()) {
      if (
        invite.id === targetId &&
        invite.businessId === auth.user.businessId
      ) {
        foundCode = code;
        break;
      }
    }
    if (foundCode) {
      staffInvites.delete(foundCode);
      response.writeHead(204);
      response.end();
      return;
    }
    sendError(response, 404, "NOT_FOUND", "Invite not found in this business.");
    return;
  }

  if (path === "/v1/staff-invites" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    if (auth.user.userRole !== "OWNER") {
      sendError(response, 403, "FORBIDDEN", "Only an owner can invite staff.");
      return;
    }
    const body = await readJson(request);
    sequence += 1;
    const code = `mock-invite-code-${String(sequence).padStart(8, "0")}`;
    const inviteId = `invite-${sequence}`;
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
    staffInvites.set(code, {
      id: inviteId,
      role: body.role,
      customRoleId: body.customRoleId ?? null,
      businessId: auth.user.businessId,
      businessName: auth.user.businessName,
      businessStatus: auth.user.businessStatus,
      createdAt,
      expiresAt,
      createdByName: auth.user.name ?? "Owner",
    });
    sendJson(response, 201, {
      id: inviteId,
      code,
      role: body.role,
      customRoleId: body.customRoleId ?? null,
      expiresAt,
    });
    return;
  }

  if (path === "/v1/staff-invites/preview" && request.method === "POST") {
    const body = await readJson(request);
    const invite = staffInvites.get(body.code);
    if (!invite) {
      sendError(
        response,
        400,
        "INVALID_INVITE",
        "Invalid or expired invite code. [mock-backend]",
      );
      return;
    }
    sendJson(response, 200, {
      businessName: invite.businessName,
      role: invite.role,
      expiresAt:
        invite.expiresAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
    });
    return;
  }

  if (path === "/v1/staff-invites/accept" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const invite = staffInvites.get(body.code);
    if (!invite) {
      sendError(
        response,
        400,
        "INVALID_INVITE",
        "Invalid or expired invite code. [mock-backend]",
      );
      return;
    }
    staffInvites.delete(body.code);
    auth.user.userRole = invite.role;
    auth.user.businessId = invite.businessId;
    auth.user.businessName = invite.businessName;
    auth.user.businessStatus = invite.businessStatus;
    const role = invite.customRoleId
      ? roles.get(invite.businessId)?.get(invite.customRoleId)
      : undefined;
    auth.user.customRoleId = invite.customRoleId ?? null;
    auth.user.customPermissions =
      role && !role.isBuiltin ? role.permissions : undefined;
    sendJson(response, 201, {
      businessId: invite.businessId,
      businessName: invite.businessName,
      role: invite.role,
    });
    return;
  }

  // Like the backend: public, creates a new email, and checks the password of
  // a known one. The mock user holds one business, so joining replaces it.
  if (path === "/v1/staff-invites/redeem" && request.method === "POST") {
    const body = await readJson(request);
    const invite = staffInvites.get(body.code);
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const existing = users.get(email);
    if (!invite || (existing && existing.password !== body.password)) {
      sendError(
        response,
        400,
        "INVALID_INVITE",
        "Invalid or expired invite code. [mock-backend]",
      );
      return;
    }
    staffInvites.delete(body.code);
    sequence += 1;
    const user = existing ?? {
      id: `user-${sequence}`,
      name: body.name,
      email,
      password: body.password,
    };
    user.userRole = invite.role;
    user.businessId = invite.businessId;
    user.businessName = invite.businessName;
    user.businessStatus = invite.businessStatus;
    const role = invite.customRoleId
      ? roles.get(invite.businessId)?.get(invite.customRoleId)
      : undefined;
    user.customRoleId = invite.customRoleId ?? null;
    user.customPermissions =
      role && !role.isBuiltin ? role.permissions : undefined;
    users.set(email, user);
    sendJson(response, 201, {
      id: user.id,
      name: user.name,
      email: user.email,
      role: invite.role,
      isActive: true,
      createdAt: new Date().toISOString(),
    });
    return;
  }

  if (path === "/v1/tables" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, {
      data: e2eTables,
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  // Order specs run in parallel, so each uses its own "table-order-*" id that
  // is not on the shared floor list.
  const singleTableMatch = path.match(/^\/v1\/tables\/([^/]+)$/);
  if (singleTableMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const id = singleTableMatch[1];
    const table =
      e2eTables.find((item) => item.id === id) ??
      (id.startsWith("table-order-")
        ? { ...e2eTables[0], id, name: "Garden 4" }
        : null);
    if (!table) {
      sendError(response, 404, "NOT_FOUND", "Table not found.");
      return;
    }
    sendJson(response, 200, table);
    return;
  }

  if (path === "/v1/work-sessions/settings") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, { timeTrackingEnabled: false });
    return;
  }

  // Stored notifications (Phase 30): the shared mock starts with none.
  if (path.startsWith("/v1/notifications")) {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, {
      data: [],
      meta: { nextCursor: null, hasMore: false },
      unreadCount: 0,
    });
    return;
  }

  // Order approval (Phase 29) and the work counter (Phases 36 and 37): both
  // off by default, so the other specs keep their behavior.
  if (path === "/v1/order-settings") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, { autoAcceptOrders: true, updatedAt: null });
    return;
  }

  if (path === "/v1/work-sessions/me" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, {
      timeTrackingEnabled: false,
      outsideWorkingHours: false,
      shiftNotStarted: false,
      current: null,
      totals: { todaySeconds: 0, weekSeconds: 0, monthSeconds: 0 },
    });
    return;
  }

  if (path === "/v1/table-requests" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, {
      data: [
        {
          id: "request-e2e-1",
          tableId: "table-e2e-1",
          billId: null,
          type: "SERVICE",
          status: "PENDING",
          note: "Water, please",
          items: null,
          createdByUserId: "user-e2e-1",
          handledByUserId: null,
          rejectionReason: null,
          version: 1,
          createdAt: new Date().toISOString(),
          acceptedAt: null,
          completedAt: null,
          rejectedAt: null,
          cancelledAt: null,
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  if (path === "/v1/table-requests" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    sendJson(response, 201, {
      id: "request-e2e-created",
      tableId: body.tableId,
      billId: body.billId ?? null,
      type: body.type ?? "SERVICE",
      status: "PENDING",
      note: body.note ?? null,
      items: body.items ?? null,
      createdByUserId: auth.user.userId,
      handledByUserId: null,
      rejectionReason: null,
      version: 1,
      createdAt: new Date().toISOString(),
      acceptedAt: null,
      completedAt: null,
      rejectedAt: null,
      cancelledAt: null,
    });
    return;
  }

  const tableRequestActionMatch = path.match(
    /^\/v1\/table-requests\/([^/]+)\/(accept|reject|complete|cancel)$/,
  );
  if (tableRequestActionMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const action = tableRequestActionMatch[2];
    sendJson(response, 200, {
      id: tableRequestActionMatch[1],
      tableId: "table-e2e-1",
      billId: null,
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
      createdByUserId: "user-e2e-1",
      handledByUserId: auth.user.userId,
      rejectionReason: action === "reject" ? "Busy" : null,
      version: 2,
      createdAt: new Date().toISOString(),
      acceptedAt: null,
      completedAt: null,
      rejectedAt: null,
      cancelledAt: null,
    });
    return;
  }

  if (path === "/v1/categories" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, {
      data: e2eCategories,
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  if (path === "/v1/products" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, {
      data: e2eProducts,
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  if (path === "/v1/qr-menus" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    sendJson(response, 200, { data: [...e2eQrMenus.values()] });
    return;
  }

  if (path === "/v1/qr-menus" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const name = String(body.name ?? "").trim();
    if (!name) {
      sendError(response, 400, "VALIDATION_FAILED", "A menu name is required.");
      return;
    }
    sequence += 1;
    const id = `qr-menu-e2e-${sequence}`;
    const now = new Date().toISOString();
    const menu = {
      id,
      name,
      isActive: true,
      menuPath: `/qr-menu/${id}`,
      menuUrl: `http://localhost:3001/qr-menu/${id}`,
      qrImageUrl: null,
      qrImageDataUrl: e2eQrImageDataUrl,
      productIds: Array.isArray(body.productIds) ? body.productIds : [],
      createdAt: now,
      updatedAt: now,
    };
    e2eQrMenus.set(id, menu);
    sendJson(response, 201, menu);
    return;
  }

  const qrMenuMatch = path.match(/^\/v1\/qr-menus\/([^/]+)$/);
  if (qrMenuMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const menu = e2eQrMenus.get(qrMenuMatch[1]);
    if (!menu) {
      sendError(response, 404, "NOT_FOUND", "QR menu not found.");
      return;
    }
    sendJson(response, 200, menu);
    return;
  }

  if (qrMenuMatch && request.method === "PATCH") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eQrMenus.get(qrMenuMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "QR menu not found.");
      return;
    }
    const body = await readJson(request);
    const updated = {
      ...existing,
      ...(typeof body.name === "string" ? { name: body.name.trim() } : {}),
      ...(Array.isArray(body.productIds)
        ? { productIds: body.productIds }
        : {}),
      ...(typeof body.isActive === "boolean"
        ? { isActive: body.isActive }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    e2eQrMenus.set(updated.id, updated);
    sendJson(response, 200, updated);
    return;
  }

  if (qrMenuMatch && request.method === "DELETE") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    if (!e2eQrMenus.delete(qrMenuMatch[1])) {
      sendError(response, 404, "NOT_FOUND", "QR menu not found.");
      return;
    }
    response.writeHead(204);
    response.end();
    return;
  }

  const qrImageMatch = path.match(/^\/v1\/qr-menus\/([^/]+)\/qr$/);
  if (qrImageMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const menu = e2eQrMenus.get(qrImageMatch[1]);
    if (!menu) {
      sendError(response, 404, "NOT_FOUND", "QR menu not found.");
      return;
    }
    sendJson(response, 200, menu);
    return;
  }

  if (path === "/v1/bills" && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const status = url.searchParams.get("status");
    const tableId = url.searchParams.get("tableId");
    const paymentMethod = url.searchParams.get("paymentMethod");
    const billType = url.searchParams.get("billType");
    const actorUserId = url.searchParams.get("actorUserId");
    const sort =
      url.searchParams.get("sort") === "oldest" ? "oldest" : "newest";
    const dateField =
      url.searchParams.get("dateField") === "openedAt"
        ? "openedAt"
        : "closedAt";
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const data = [...e2eBills.values()]
      .filter((bill) => !floor.owns(bill))
      .filter((bill) => !status || bill.status === status)
      .filter((bill) => !tableId || bill.tableId === tableId)
      .filter((bill) => !paymentMethod || bill.paymentMethod === paymentMethod)
      .filter((bill) => !billType || bill.billType === billType)
      .filter((bill) => !actorUserId || bill.openedByUserId === actorUserId)
      .filter((bill) => {
        // Without a range, an open bill (no closing time) is listed too.
        if (!from && !to) return true;
        const value = bill[dateField];
        if (!value) return false;
        // The client sends instants, like the real backend takes them.
        const at = Date.parse(value);
        return (
          (!from || at >= Date.parse(from)) && (!to || at <= Date.parse(to))
        );
      })
      .sort((a, b) => {
        const left = a[dateField] ?? a.openedAt ?? "";
        const right = b[dateField] ?? b.openedAt ?? "";
        return sort === "oldest"
          ? left.localeCompare(right)
          : right.localeCompare(left);
      })
      .map((bill) =>
        bill.status === "OPEN" && !bill.orderPhase
          ? { ...bill, orderPhase: "OPEN_ORDER", orderPhaseUpdatedAt: null }
          : bill,
      );
    const requestedLimit = Number(url.searchParams.get("limit") ?? 20);
    const limit =
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.min(requestedLimit, 100)
        : 20;
    const offset = Number(url.searchParams.get("cursor") ?? 0) || 0;
    const page = data.slice(offset, offset + limit);
    sendJson(response, 200, {
      data: page,
      meta: {
        nextCursor:
          offset + page.length < data.length
            ? String(offset + page.length)
            : null,
        hasMore: offset + page.length < data.length,
      },
    });
    return;
  }

  const orderPhaseMatch = path.match(/^\/v1\/bills\/([^/]+)\/order-phase$/);
  if (orderPhaseMatch && request.method === "PATCH") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const bill = e2eBills.get(orderPhaseMatch[1]);
    if (!bill) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    if (bill.status !== "OPEN") {
      sendError(response, 409, "BILL_NOT_OPEN", "Bill is not open.");
      return;
    }
    const body = await readJson(request);
    const orderPhase = body.orderPhase;
    if (!["OPEN_ORDER", "PREPARING", "READY", "SERVED"].includes(orderPhase)) {
      sendError(response, 400, "INVALID_ORDER_PHASE", "Invalid order phase.");
      return;
    }
    if (staleVersion(request, bill)) {
      sendError(response, 409, "VERSION_CONFLICT", "The bill has changed.");
      return;
    }
    const updated = {
      ...bill,
      orderPhase,
      orderPhaseUpdatedAt: new Date().toISOString(),
      version: bill.version + 1,
    };
    e2eBills.set(updated.id, updated);
    broadcastBillUpdated(auth.user.businessId, updated, null);
    sendJson(response, 200, updated);
    return;
  }

  const receiptsListMatch = path.match(
    /^\/v1\/receipts\/bills\/([^/]+)\/receipts$/,
  );
  if (receiptsListMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const billId = receiptsListMatch[1];
    // columns parameter is accepted but not used in mock
    url.searchParams.get("columns");
    const data = [...e2eReceipts.values()].filter(
      (receipt) => receipt.snapshot.billId === billId,
    );
    sendJson(response, 200, {
      data,
      total: data.length,
    });
    return;
  }

  if (receiptsListMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const billId = receiptsListMatch[1];
    const bill = e2eBills.get(billId);
    if (!bill) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const body = await readJson(request);
    const kind = body.kind ?? "BILL_SUMMARY";
    if (kind === "PAYMENT_SLIP" && bill.status !== "CLOSED") {
      sendError(response, 409, "BILL_NOT_CLOSED", "Bill is not closed.");
      return;
    }
    if (kind === "PAYMENT_SLIP" && bill.remainingTotalKurus > 0) {
      sendError(
        response,
        409,
        "BILL_NOT_FULLY_PAID",
        "Bill is not fully paid.",
      );
      return;
    }
    sequence += 1;
    const receiptNo = e2eReceipts.size + 1;
    const now = new Date().toISOString();
    const receipt = {
      id: `receipt-e2e-${sequence}`,
      receiptNo,
      kind,
      snapshot: {
        billId: bill.id,
        status: bill.status,
        billType: bill.billType,
        label: bill.label,
        currency: bill.currency,
        subtotalKurus: bill.subtotalKurus,
        discountTotalKurus: bill.discountTotalKurus,
        paidTotalKurus: bill.paidTotalKurus,
        changeDueKurus: bill.changeDueKurus,
        totalKurus: bill.totalKurus,
        lines: bill.items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          unitPriceKurus: item.unitPriceKurus,
          vatRatePercent: item.vatRatePercent,
          station: item.station,
          quantity: item.quantity,
          note: item.note,
          lineTotalKurus: item.lineTotalKurus,
        })),
        discounts: bill.discounts,
        payments: bill.payments,
        legalProfile: null,
        printedAt: now,
      },
      renderedText: `=== receipt ${receiptNo} (${kind}) ===`,
      createdByUserId: auth.user.id,
      printCount: 1,
      reprintedAt: null,
      reprintedByUserId: null,
      createdAt: now,
      updatedAt: now,
    };
    e2eReceipts.set(receipt.id, receipt);
    sendJson(response, 200, receipt);
    return;
  }

  const receiptReprintMatch = path.match(/^\/v1\/receipts\/([^/]+)\/reprint$/);
  if (receiptReprintMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const receiptId = receiptReprintMatch[1];
    const receipt = e2eReceipts.get(receiptId);
    if (!receipt) {
      sendError(response, 404, "NOT_FOUND", "Receipt not found.");
      return;
    }
    const updatedReceipt = {
      ...receipt,
      printCount: receipt.printCount + 1,
      reprintedAt: new Date().toISOString(),
      reprintedByUserId: auth.user.id,
      updatedAt: new Date().toISOString(),
    };
    e2eReceipts.set(receiptId, updatedReceipt);
    sendJson(response, 200, updatedReceipt);
    return;
  }

  if (path === "/v1/bills" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const { occupied, ...served } = floor.openOn(auth.user, body.tableId);
    if (occupied) {
      sendError(response, 409, "TABLE_OCCUPIED", "The table has a bill.");
      return;
    }
    sequence += 1;
    const bill = {
      id: `bill-e2e-${sequence}`,
      billType: body.billType ?? "DINE_IN",
      tableId: body.tableId ?? null,
      label: body.label ?? null,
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
      openedAt: new Date().toISOString(),
      openDurationSeconds: 0,
      orderPhase: "OPEN_ORDER",
      orderPhaseUpdatedAt: null,
      openedByUserId: auth.user.id,
      openedByUserName: auth.user.displayName ?? auth.user.name ?? "Demo Owner",
      closedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      cancelledByUserId: null,
      sentItemIds: [],
      ...served,
    };
    e2eBills.set(bill.id, bill);
    broadcastBillUpdated(auth.user.businessId, bill, null);
    sendJson(response, 201, bill);
    return;
  }

  const billItemMatch = path.match(/^\/v1\/bills\/([^/]+)\/items$/);
  if (billItemMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billItemMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const body = await readJson(request);
    if (staleVersion(request, existing)) {
      sendError(response, 409, "VERSION_CONFLICT", "The bill changed.");
      return;
    }
    sequence += 1;
    const product =
      e2eProducts.find((entry) => entry.id === body.productId) ??
      e2eProducts[0];
    const item = {
      id: timeOrderedId(sequence),
      productId: product.id,
      productName: body.barcode ? "Barcode coffee" : product.name,
      unitPriceKurus: product.unitPriceKurus,
      vatRatePercent: 10,
      station: "BAR",
      quantity: Number(body.quantity ?? 1),
      note: body.note ?? null,
      lineTotalKurus: Number(body.quantity ?? 1) * product.unitPriceKurus,
    };
    const totalKurus = existing.items.reduce(
      (total, line) => total + line.lineTotalKurus,
      item.lineTotalKurus,
    );
    // Cash credit pays for new items first.
    const credit = existing.unappliedPaymentKurus ?? 0;
    const creditApplied = Math.min(credit, item.lineTotalKurus);
    const updated = {
      ...existing,
      items: [...existing.items, item],
      subtotalKurus: totalKurus,
      totalKurus,
      paidTotalKurus: existing.paidTotalKurus + creditApplied,
      unappliedPaymentKurus: credit - creditApplied,
      remainingTotalKurus: Math.max(
        totalKurus - existing.paidTotalKurus - credit,
        0,
      ),
      version: existing.version + 1,
    };
    floor.save(updated);
    sendJson(response, 200, updated);
    return;
  }

  const bulkRemoveMatch = path.match(
    /^\/v1\/bills\/([^/]+)\/items\/bulk-remove$/,
  );
  if (bulkRemoveMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(bulkRemoveMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const body = await readJson(request);
    if (staleVersion(request, existing)) {
      sendError(response, 409, "VERSION_CONFLICT", "The bill changed.");
      return;
    }
    const items = existing.items.filter(
      (item) => !body.itemIds.includes(item.id),
    );
    const totalKurus = items.reduce(
      (total, line) => total + line.lineTotalKurus,
      0,
    );
    const updated = {
      ...existing,
      items,
      subtotalKurus: totalKurus,
      totalKurus,
      remainingTotalKurus: totalKurus - existing.paidTotalKurus,
      version: existing.version + 1,
    };
    floor.save(updated);
    sendJson(response, 200, updated);
    return;
  }

  const billLogsMatch = path.match(/^\/v1\/bills\/([^/]+)\/logs$/);
  if (billLogsMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billLogsMatch[1]);
    sendJson(response, 200, {
      data: existing
        ? [
            {
              id: `log-${existing.id}`,
              billId: existing.id,
              action: "BILL_OPENED",
              actorUserId: existing.openedByUserId,
              actorUserName: existing.openedByUserName,
              details: null,
              createdAt: existing.openedAt,
            },
            ...floor.logs(existing.id),
          ]
        : [],
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  const billSendMatch = path.match(/^\/v1\/bills\/([^/]+)\/send$/);
  if (billSendMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billSendMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const sentItemIds = new Set(existing.sentItemIds ?? []);
    const unsentItems = existing.items.filter(
      (item) => !sentItemIds.has(item.id),
    );
    const updated = {
      ...existing,
      sentItemIds: [...sentItemIds, ...unsentItems.map((item) => item.id)],
      version: existing.version + (unsentItems.length > 0 ? 1 : 0),
    };
    floor.save(updated);
    sendJson(response, 200, {
      stations:
        unsentItems.length > 0
          ? [
              {
                station: "BAR",
                items: unsentItems.map((item) => ({
                  id: item.id,
                  productName: item.productName,
                  quantity: item.quantity,
                  note: item.note,
                })),
              },
            ]
          : [],
      bill: updated,
    });
    return;
  }

  const billPaymentMatch = path.match(/^\/v1\/bills\/([^/]+)\/payments$/);
  if (billPaymentMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billPaymentMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const body = await readJson(request);
    if (staleVersion(request, existing)) {
      sendError(response, 409, "VERSION_CONFLICT", "The bill changed.");
      return;
    }
    const amountKurus = Number(body.amountKurus ?? 0);
    if (amountKurus > existing.remainingTotalKurus && body.method !== "CASH") {
      sendError(response, 409, "PAYMENT_EXCEEDS_REMAINING", "Too much.");
      return;
    }
    sequence += 1;
    const payment = {
      id: `payment-e2e-${sequence}`,
      method: body.method ?? "CASH",
      amountKurus,
      tenderedKurus: body.tenderedKurus ?? amountKurus,
      changeDueKurus: (body.tenderedKurus ?? amountKurus) - amountKurus,
      terminalReference: null,
      createdByUserId: "user-e2e-1",
      createdAt: new Date().toISOString(),
      occurredAt: body.occurredAt ?? null,
      voidedAt: null,
      voidReason: null,
      voidedByUserId: null,
    };
    const paidTotalKurus = existing.paidTotalKurus + amountKurus;
    const keptKurus =
      body.cashSettlement === "KEEP_AS_CREDIT"
        ? payment.tenderedKurus - amountKurus
        : 0;
    payment.changeDueKurus -= keptKurus;
    payment.unappliedPaymentKurus = keptKurus;
    const updated = {
      ...existing,
      payments: [...existing.payments, payment],
      paidTotalKurus,
      unappliedPaymentKurus: (existing.unappliedPaymentKurus ?? 0) + keptKurus,
      remainingTotalKurus: Math.max(existing.totalKurus - paidTotalKurus, 0),
      version: existing.version + 1,
    };
    floor.save(updated);
    sendJson(response, 200, updated);
    return;
  }

  const billDiscountMatch = path.match(/^\/v1\/bills\/([^/]+)\/discounts$/);
  if (billDiscountMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billDiscountMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const body = await readJson(request);
    const appliedAmountKurus = body.percentBasisPoints
      ? Math.floor(
          (existing.totalKurus * Number(body.percentBasisPoints)) / 10000,
        )
      : Number(body.amountKurus ?? 0);
    const discount = {
      id: `discount-e2e-${sequence + 1}`,
      billItemId: body.billItemId ?? null,
      kind: body.percentBasisPoints ? "PERCENT" : "FIXED",
      percentBasisPoints: body.percentBasisPoints ?? null,
      fixedAmountKurus: body.amountKurus ?? null,
      appliedAmountKurus,
      reason: body.reason,
      createdByUserId: "user-e2e-owner",
      createdAt: new Date().toISOString(),
    };
    const discountTotalKurus = existing.discountTotalKurus + appliedAmountKurus;
    const updated = {
      ...existing,
      discounts: [...existing.discounts, discount],
      discountTotalKurus,
      totalKurus: Math.max(existing.subtotalKurus - discountTotalKurus, 0),
      remainingTotalKurus: Math.max(
        existing.subtotalKurus - discountTotalKurus - existing.paidTotalKurus,
        0,
      ),
      version: existing.version + 1,
    };
    floor.save(updated);
    sendJson(response, 200, updated);
    return;
  }

  const billDiscountRemoveMatch = path.match(
    /^\/v1\/bills\/([^/]+)\/discounts\/([^/]+)$/,
  );
  if (billDiscountRemoveMatch && request.method === "DELETE") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billDiscountRemoveMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const removed = existing.discounts.find(
      (discount) => discount.id === billDiscountRemoveMatch[2],
    );
    const discountTotalKurus = Math.max(
      existing.discountTotalKurus - (removed?.appliedAmountKurus ?? 0),
      0,
    );
    const updated = {
      ...existing,
      discounts: existing.discounts.filter(
        (discount) => discount.id !== billDiscountRemoveMatch[2],
      ),
      discountTotalKurus,
      totalKurus: Math.max(existing.subtotalKurus - discountTotalKurus, 0),
      remainingTotalKurus: Math.max(
        existing.subtotalKurus - discountTotalKurus - existing.paidTotalKurus,
        0,
      ),
      version: existing.version + 1,
    };
    floor.save(updated);
    sendJson(response, 200, updated);
    return;
  }

  const billCloseMatch = path.match(/^\/v1\/bills\/([^/]+)\/close$/);
  if (billCloseMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billCloseMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    if (existing.remainingTotalKurus > 0) {
      sendError(
        response,
        409,
        "BILL_NOT_FULLY_PAID",
        "Bill is not fully paid.",
      );
      return;
    }
    const updated = {
      ...existing,
      status: "CLOSED",
      unappliedPaymentKurus: 0,
      closedAt: new Date().toISOString(),
      version: existing.version + 1,
    };
    floor.save(updated);
    floor.ended(updated);
    sendJson(response, 200, updated);
    return;
  }

  const billCancelMatch = path.match(/^\/v1\/bills\/([^/]+)\/cancel$/);
  if (billCancelMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(billCancelMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    if (existing.status !== "OPEN") {
      sendError(response, 409, "VERSION_CONFLICT", "Bill is not open.");
      return;
    }
    const body = await readJson(request);
    const updated = {
      ...existing,
      status: "CANCELLED",
      cancellationReason: body.reason ?? "Cancelled",
      cancelledByUserId: auth.user.id,
      cancelledAt: new Date().toISOString(),
      version: existing.version + 1,
    };
    floor.save(updated);
    floor.ended(updated);
    sendJson(response, 200, updated);
    return;
  }

  const invoiceListMatch = path.match(/^\/v1\/bills\/([^/]+)\/invoices$/);
  if (invoiceListMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(invoiceListMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    sendJson(response, 200, {
      data: [...e2eInvoiceRequests.values()].filter(
        (invoice) => invoice.billId === invoiceListMatch[1],
      ),
    });
    return;
  }

  const invoiceCreateMatch = path.match(/^\/v1\/bills\/([^/]+)\/invoices$/);
  if (invoiceCreateMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(invoiceCreateMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    if (existing.status !== "CLOSED") {
      sendError(response, 409, "BILL_NOT_CLOSED", "Bill is not closed.");
      return;
    }
    const body = await readJson(request);
    const buyer = body.buyer ?? {};
    if (String(buyer.name ?? "").trim() === "Provider disabled") {
      sendError(
        response,
        503,
        "FEATURE_DISABLED",
        "The e-document provider is not configured.",
      );
      return;
    }
    const active = [...e2eInvoiceRequests.values()].find(
      (invoice) =>
        invoice.billId === invoiceCreateMatch[1] && invoice.status !== "FAILED",
    );
    if (active) {
      sendError(
        response,
        409,
        "INVOICE_REQUEST_ALREADY_EXISTS",
        "An active invoice request already exists.",
      );
      return;
    }
    sequence += 1;
    const now = new Date().toISOString();
    const invoice = {
      id: `invoice-e2e-${sequence}`,
      billId: invoiceCreateMatch[1],
      documentType: "E_ARCHIVE",
      status:
        String(buyer.name).trim() === "Failed Buyer" ? "FAILED" : "QUEUED",
      buyer: {
        name: String(buyer.name).trim(),
        email: buyer.email ?? null,
        address: buyer.address ?? null,
      },
      providerReference: null,
      documentUrl: null,
      issuedAt: null,
      testMarking: "TEST - MALI DEGERI YOKTUR",
      errorCode:
        String(buyer.name).trim() === "Failed Buyer"
          ? "EDOCUMENT_UNAVAILABLE"
          : null,
      errorMessage:
        String(buyer.name).trim() === "Failed Buyer"
          ? "Mock provider failed."
          : null,
      attempts: 1,
      createdByUserId: auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    e2eInvoiceRequests.set(invoice.id, invoice);
    sendJson(response, 202, invoice);
    return;
  }

  const invoiceDetailMatch = path.match(
    /^\/v1\/bills\/([^/]+)\/invoices\/([^/]+)$/,
  );
  if (invoiceDetailMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const invoice = e2eInvoiceRequests.get(invoiceDetailMatch[2]);
    if (!invoice || invoice.billId !== invoiceDetailMatch[1]) {
      sendError(response, 404, "NOT_FOUND", "Invoice request not found.");
      return;
    }
    sendJson(response, 200, invoice);
    return;
  }

  const invoiceRetryMatch = path.match(
    /^\/v1\/bills\/([^/]+)\/invoices\/([^/]+)\/retry$/,
  );
  if (invoiceRetryMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const invoice = e2eInvoiceRequests.get(invoiceRetryMatch[2]);
    if (!invoice || invoice.billId !== invoiceRetryMatch[1]) {
      sendError(response, 404, "NOT_FOUND", "Invoice request not found.");
      return;
    }
    if (invoice.status !== "FAILED") {
      sendError(
        response,
        409,
        "INVOICE_NOT_RETRYABLE",
        "Invoice is not retryable.",
      );
      return;
    }
    const updated = {
      ...invoice,
      status: "QUEUED",
      attempts: invoice.attempts + 1,
      errorCode: null,
      errorMessage: null,
      updatedAt: new Date().toISOString(),
    };
    e2eInvoiceRequests.set(updated.id, updated);
    sendJson(response, 202, updated);
    return;
  }

  const singleBillMatch = path.match(/^\/v1\/bills\/([^/]+)$/);
  if (singleBillMatch && request.method === "GET") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(singleBillMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    sendJson(response, 200, existing);
    return;
  }

  const moveMatch = path.match(/^\/v1\/bills\/([^/]+)\/move$/);
  if (moveMatch && request.method === "PATCH") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const existing = e2eBills.get(moveMatch[1]);
    if (!existing) {
      sendError(response, 404, "NOT_FOUND", "Bill not found.");
      return;
    }
    const body = await readJson(request);
    const previousTableId = existing.tableId;
    const updated = {
      ...existing,
      tableId: body.tableId,
      version: existing.version + 1,
    };
    e2eBills.set(updated.id, updated);
    broadcastBillUpdated(auth.user.businessId, updated, previousTableId);
    sendJson(response, 200, updated);
    return;
  }

  const mergeMatch = path.match(/^\/v1\/bills\/([^/]+)\/merge$/);
  if (mergeMatch && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const sourceBill = e2eBills.get(mergeMatch[1]);
    if (!sourceBill) {
      sendError(response, 404, "NOT_FOUND", "Source bill not found.");
      return;
    }
    const body = await readJson(request);
    const targetBillId = body.targetBillId;
    const targetBill = e2eBills.get(targetBillId);
    if (!targetBill) {
      sendError(response, 404, "NOT_FOUND", "Target bill not found.");
      return;
    }
    if (sourceBill.status !== "OPEN" || targetBill.status !== "OPEN") {
      sendError(
        response,
        409,
        "VERSION_CONFLICT",
        "One or both bills are not open.",
      );
      return;
    }
    if (sourceBill.businessId !== targetBill.businessId) {
      sendError(
        response,
        409,
        "VERSION_CONFLICT",
        "Bills belong to different businesses.",
      );
      return;
    }
    if (
      body.targetVersion !== undefined &&
      targetBill.version !== body.targetVersion
    ) {
      sendError(
        response,
        409,
        "VERSION_CONFLICT",
        "Target bill version is stale.",
      );
      return;
    }
    if (staleVersion(request, sourceBill)) {
      sendError(
        response,
        409,
        "VERSION_CONFLICT",
        "Source bill version is stale.",
      );
      return;
    }
    const mergedItems = [...targetBill.items, ...sourceBill.items];
    const mergedSubtotal = mergedItems.reduce(
      (sum, item) => sum + item.lineTotalKurus,
      0,
    );
    const mergedDiscountTotal =
      (targetBill.discountTotalKurus ?? 0) +
      (sourceBill.discountTotalKurus ?? 0);
    const mergedPayments = [...targetBill.payments, ...sourceBill.payments];
    const mergedPaidTotal = mergedPayments.reduce(
      (sum, p) => sum + p.amountKurus,
      0,
    );
    const mergedTotal = Math.max(mergedSubtotal - mergedDiscountTotal, 0);
    const mergedRemaining = Math.max(mergedTotal - mergedPaidTotal, 0);
    const updatedTarget = {
      ...targetBill,
      items: mergedItems,
      subtotalKurus: mergedSubtotal,
      discountTotalKurus: mergedDiscountTotal,
      discounts: [
        ...(targetBill.discounts ?? []),
        ...(sourceBill.discounts ?? []),
      ],
      payments: mergedPayments,
      paidTotalKurus: mergedPaidTotal,
      totalKurus: mergedTotal,
      remainingTotalKurus: mergedRemaining,
      changeDueKurus: mergedPayments
        .filter((p) => p.method === "CASH")
        .reduce(
          (sum, p) => sum + (p.tenderedKurus ?? p.amountKurus) - p.amountKurus,
          0,
        ),
      version: targetBill.version + 1,
      sentItemIds: [
        ...(targetBill.sentItemIds ?? []),
        ...(sourceBill.sentItemIds ?? []),
      ],
    };
    e2eBills.set(targetBillId, updatedTarget);
    e2eBills.delete(mergeMatch[1]);
    broadcastBillUpdated(auth.user.businessId, updatedTarget, null);
    sendJson(response, 200, updatedTarget);
    return;
  }

  if (path.endsWith("/socket.io/")) {
    const sid = url.searchParams.get("sid");
    if (request.method === "GET" && !sid) {
      sequence += 1;
      const newSid = `eio-${sequence}`;
      wsClients.set(newSid, {
        sid: newSid,
        businessId: null,
        nsConnected: false,
        queue: [],
        pendingPoll: null,
      });
      response.writeHead(200, { "Content-Type": "text/plain; charset=UTF-8" });
      response.end(
        `0${JSON.stringify({
          sid: newSid,
          upgrades: [],
          pingInterval: 25000,
          pingTimeout: 20000,
        })}`,
      );
      return;
    }

    const client = sid ? wsClients.get(sid) : undefined;
    if (!client) {
      sendError(response, 400, "UNKNOWN_SID", "Unknown session ID.");
      return;
    }

    if (request.method === "POST") {
      const chunks = [];
      for await (const chunk of request) {
        chunks.push(chunk);
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      for (const part of raw.split("\x1e")) {
        if (part.startsWith("40/ws,")) {
          const authPayload = JSON.parse(part.slice("40/ws,".length));
          const sessionId = accessIndex.get(authPayload?.token ?? "");
          const session = sessionId ? sessions.get(sessionId) : undefined;
          const user = session ? users.get(session.email) : undefined;
          if (!user?.businessId) {
            pushWsPacket(
              client,
              `44/ws,${JSON.stringify({ message: "Unauthorized" })}`,
            );
          } else {
            client.businessId = user.businessId;
            client.nsConnected = true;
            pushWsPacket(
              client,
              `40/ws,${JSON.stringify({ sid: `ns-${client.sid}` })}`,
            );
          }
        }
      }
      response.writeHead(200, { "Content-Type": "text/plain; charset=UTF-8" });
      response.end("ok");
      return;
    }

    if (request.method === "GET") {
      if (client.queue.length > 0) {
        const payload = client.queue.join("\x1e");
        client.queue.length = 0;
        response.writeHead(200, {
          "Content-Type": "text/plain; charset=UTF-8",
        });
        response.end(payload);
        return;
      }
      const timer = setTimeout(() => {
        if (client.pendingPoll?.response === response) {
          client.pendingPoll = null;
          response.writeHead(200, {
            "Content-Type": "text/plain; charset=UTF-8",
          });
          response.end("2");
        }
      }, 15000);
      client.pendingPoll = { response, timer };
      request.on("close", () => {
        clearTimeout(timer);
        if (client.pendingPoll?.response === response) {
          client.pendingPoll = null;
        }
      });
      return;
    }
  }

  if (path === "/v1/admin/auth/login" && request.method === "POST") {
    const body = await readJson(request);
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");
    if (email !== "admin@pos.example" || password !== "Admin!2345") {
      sendError(
        response,
        401,
        "INVALID_CREDENTIALS",
        "[mock-backend] Invalid admin credentials.",
      );
      return;
    }
    sequence += 1;
    const sessionId = `admin-session-${sequence}`;
    const accessToken = `admin-access-${sequence}`;
    const refreshToken = `mock-admin-refresh-${sequence}`;
    sessions.set(sessionId, {
      id: sessionId,
      email: "admin@pos.example",
      accessToken,
      refreshToken,
      isAdmin: true,
    });
    accessIndex.set(accessToken, sessionId);
    sendJson(response, 200, {
      accessToken,
      refreshToken,
      sessionId,
      expiresIn: 900,
      adminId: "admin-1",
      adminName: "Ada Yilmaz",
      adminEmail: "admin@pos.example",
    });
    return;
  }

  if (path === "/v1/admin/auth/refresh" && request.method === "POST") {
    const body = await readJson(request);
    const token = String(body.refreshToken ?? "");
    const found = Array.from(sessions.values()).find(
      (s) => s.isAdmin && s.refreshToken === token,
    );
    if (!found) {
      sendError(response, 401, "INVALID_REFRESH", "Invalid admin refresh.");
      return;
    }
    sequence += 1;
    const nextAccess = `admin-access-${sequence}`;
    const nextRefresh = `mock-admin-refresh-${sequence}`;
    accessIndex.delete(found.accessToken);
    found.accessToken = nextAccess;
    found.refreshToken = nextRefresh;
    accessIndex.set(nextAccess, found.id);
    sendJson(response, 200, {
      accessToken: nextAccess,
      refreshToken: nextRefresh,
      sessionId: found.id,
      expiresIn: 900,
      adminId: "admin-1",
      adminName: "Ada Yilmaz",
      adminEmail: "admin@pos.example",
    });
    return;
  }

  if (path === "/v1/admin/auth/logout" && request.method === "POST") {
    response.writeHead(204);
    response.end();
    return;
  }

  if (path === "/v1/admin/auth/me" && request.method === "GET") {
    const authHeader = String(request.headers.authorization ?? "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const sessionId = accessIndex.get(token);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session?.isAdmin) {
      sendError(response, 401, "UNAUTHORIZED", "Admin auth required.");
      return;
    }
    sendJson(response, 200, {
      adminId: "admin-1",
      adminName: "Ada Yilmaz",
      adminEmail: "admin@pos.example",
      activeSessionId: session.id,
    });
    return;
  }

  const e2eAdminBusinesses = [
    {
      businessId: "biz-e2e-1",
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
          isActive: true,
        },
      ],
    },
    {
      businessId: "biz-e2e-2",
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
      businessId: "biz-e2e-3",
      businessName: "Closed Bistro",
      status: "CANCELLED",
      closedAt: "2026-01-15T10:30:00.000Z",
      members: [],
    },
  ];

  if (path === "/v1/admin/businesses" && request.method === "GET") {
    const authHeader = String(request.headers.authorization ?? "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const sessionId = accessIndex.get(token);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session?.isAdmin) {
      sendError(response, 401, "UNAUTHORIZED", "Admin auth required.");
      return;
    }
    const status = url.searchParams.get("status");
    const cursor = url.searchParams.get("cursor");
    const filtered = status
      ? e2eAdminBusinesses.filter((b) => b.status === status)
      : e2eAdminBusinesses;
    if (!status && !cursor) {
      sendJson(response, 200, {
        data: filtered.slice(0, 2),
        meta: { nextCursor: "cursor-page-2", hasMore: true },
      });
      return;
    }
    if (!status && cursor === "cursor-page-2") {
      sendJson(response, 200, {
        data: filtered.slice(2),
        meta: { nextCursor: null, hasMore: false },
      });
      return;
    }
    sendJson(response, 200, {
      data: filtered,
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  if (
    path === "/v1/admin/businesses/biz-e2e-1/close" &&
    request.method === "POST"
  ) {
    const authHeader = String(request.headers.authorization ?? "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const sessionId = accessIndex.get(token);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session?.isAdmin) {
      sendError(response, 401, "UNAUTHORIZED", "Admin auth required.");
      return;
    }
    sendJson(response, 200, {
      ...e2eAdminBusinesses[0],
      closedAt: "2026-12-18T10:30:00.000Z",
    });
    return;
  }

  if (
    path === "/v1/admin/businesses/biz-e2e-3/reopen" &&
    request.method === "POST"
  ) {
    const authHeader = String(request.headers.authorization ?? "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const sessionId = accessIndex.get(token);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session?.isAdmin) {
      sendError(response, 401, "UNAUTHORIZED", "Admin auth required.");
      return;
    }
    sendJson(response, 200, {
      ...e2eAdminBusinesses[2],
      status: "ACTIVE",
      closedAt: null,
    });
    return;
  }

  if (
    path === "/v1/admin/businesses/biz-e2e-1/users" &&
    request.method === "POST"
  ) {
    sendJson(response, 201, {
      userId: "u-e2e-created",
      temporaryPassword: "Temp-E2E-123!",
    });
    return;
  }

  if (path === "/v1/admin/users/u-2" && request.method === "DELETE") {
    sendJson(response, 200, { success: true });
    return;
  }

  if (
    path === "/v1/admin/businesses/biz-e2e-1/subscriptions" &&
    request.method === "GET"
  ) {
    const authHeader = String(request.headers.authorization ?? "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const sessionId = accessIndex.get(token);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session?.isAdmin) {
      sendError(response, 401, "UNAUTHORIZED", "Admin auth required.");
      return;
    }
    const cursor = url.searchParams.get("cursor");
    sendJson(response, 200, {
      data: cursor
        ? [
            {
              id: "sub-e2e-2",
              source: "MANUAL",
              status: "CANCELLED",
              planCode: "manual",
              currentPeriodEnd: "2027-01-15T10:30:00.000Z",
              createdAt: "2026-12-18T11:00:00.000Z",
            },
          ]
        : [
            {
              id: "sub-e2e-1",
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
    });
    return;
  }

  if (
    /^\/v1\/admin\/businesses\/[^/]+\/notifications$/.test(path) &&
    request.method === "GET"
  ) {
    sendJson(response, 200, {
      data: [],
      meta: { nextCursor: null, hasMore: false },
    });
    return;
  }

  if (path.startsWith("/v1/admin/businesses/") && request.method === "GET") {
    const authHeader = String(request.headers.authorization ?? "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const sessionId = accessIndex.get(token);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session?.isAdmin) {
      sendError(response, 401, "UNAUTHORIZED", "Admin auth required.");
      return;
    }
    const businessId = path.slice("/v1/admin/businesses/".length);
    const found = e2eAdminBusinesses.find((b) => b.businessId === businessId);
    if (!found) {
      sendError(response, 404, "NOT_FOUND", "Business not found.");
      return;
    }
    sendJson(response, 200, found);
    return;
  }

  // Share-code endpoints (Web PLAN 27): export returns a code with the kind
  // prefix, preview validates the prefix and item count, import applies it.
  if (path === "/v1/share-codes/export" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const kind = String(body.kind ?? "tables");
    sendJson(response, 201, {
      code: `${kind}-v1-EXPORT`,
      kind,
      itemCount: 2,
    });
    return;
  }

  if (path === "/v1/share-codes/preview" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const code = String(body.code ?? "");
    const expectedKind = String(body.expectedKind ?? "tables");
    if (!code.startsWith(`${expectedKind}-`)) {
      sendError(
        response,
        400,
        "SHARE_CODE_KIND_MISMATCH",
        "The code kind does not match.",
      );
      return;
    }
    sendJson(response, 200, {
      kind: expectedKind,
      items: [
        { name: "Table 1", action: "CREATE" },
        { name: "Table 2", action: "CREATE" },
      ],
    });
    return;
  }

  if (path === "/v1/share-codes/import" && request.method === "POST") {
    const auth = requireAuth(request, response);
    if (!auth) return;
    const body = await readJson(request);
    const code = String(body.code ?? "");
    const expectedKind = String(body.expectedKind ?? "tables");
    if (!code.startsWith(`${expectedKind}-`)) {
      sendError(
        response,
        400,
        "SHARE_CODE_KIND_MISMATCH",
        "The code kind does not match.",
      );
      return;
    }
    sequence += 1;
    sendJson(response, 201, {
      kind: expectedKind,
      createdCount: 2,
      skippedCount: 0,
      createdParentsCount: 0,
      items: [],
    });
    return;
  }

  sendError(response, 404, "NOT_FOUND", "Not found.");
});

server.listen(port, () => {
  console.log(`mock-backend listening on http://localhost:${port}`);
});
