/*
 * Unit tests for the typed API client (Web PLAN 3.1). MSW is not installed,
 * so these tests inject a fake `fetch` through the client's `fetchFn`
 * option instead of intercepting HTTP. That still exercises the real
 * request building and response mapping: URL and query construction, auth
 * and mutation headers, JSON handling, the backend error envelope, network
 * failures, and abort propagation.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  ApiNetworkError,
  createApiClient,
  createIdempotencyKey,
} from "@/lib/api/client";
import type { Bill, PlanListResponse } from "@/lib/api/types";

interface CapturedCall {
  url: string;
  init: RequestInit;
}

function fakeFetch(
  handler: (call: CapturedCall) => Promise<Response> | Response,
): { fetchFn: typeof fetch; calls: CapturedCall[] } {
  const calls: CapturedCall[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: CapturedCall = { url: String(input), init: init ?? {} };
    calls.push(call);
    return handler(call);
  }) as typeof fetch;
  return { fetchFn, calls };
}

function jsonResponse(
  body: unknown,
  status = 200,
  headers?: HeadersInit,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function headerOf(call: CapturedCall, name: string): string | null {
  return new Headers(call.init.headers).get(name);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("ApiClient success path", () => {
  it("returns parsed JSON and builds the URL from the configured base", async () => {
    const { fetchFn, calls } = fakeFetch(() =>
      jsonResponse({
        data: [{ code: "cafe-monthly" }],
        meta: { nextCursor: null, hasMore: false },
      }),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000/",
      fetchFn,
    });

    const result = await client.get<PlanListResponse>("/v1/billing/plans");

    expect(result.data[0]?.code).toBe("cafe-monthly");
    expect(calls[0]?.url).toBe("http://localhost:3000/v1/billing/plans");
    expect(headerOf(calls[0]!, "Accept")).toBe("application/json");
  });

  it("falls back to NEXT_PUBLIC_API_URL when no base URL is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.example.test");
    const { fetchFn, calls } = fakeFetch(() => jsonResponse({ ok: true }));
    const client = createApiClient({ fetchFn });

    await client.get("/v1/billing/plans");

    expect(calls[0]?.url).toBe("http://api.example.test/v1/billing/plans");
  });

  it("injects the bearer token from the provider and skips it when withAuth is false", async () => {
    const { fetchFn, calls } = fakeFetch(() => jsonResponse({ ok: true }));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
      getAccessToken: () => "test-access-token",
    });

    await client.get("/v1/auth/me");
    await client.get("/v1/billing/plans", { withAuth: false });

    expect(headerOf(calls[0]!, "Authorization")).toBe(
      "Bearer test-access-token",
    );
    expect(headerOf(calls[1]!, "Authorization")).toBeNull();
  });

  it("serializes a JSON POST body with a JSON content type", async () => {
    const { fetchFn, calls } = fakeFetch(() =>
      jsonResponse({ id: "bill-1" }, 201),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    await client.post("/v1/bills", { tableId: "table-1" });

    expect(calls[0]?.init.method).toBe("POST");
    expect(calls[0]?.init.body).toBe(JSON.stringify({ tableId: "table-1" }));
    expect(headerOf(calls[0]!, "Content-Type")).toBe("application/json");
  });

  it("returns undefined for a 204 response", async () => {
    const { fetchFn } = fakeFetch(() => new Response(null, { status: 204 }));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    await expect(client.delete("/v1/tables/table-1")).resolves.toBeUndefined();
  });

  it("builds cursor pagination query parameters and drops nulls", async () => {
    const { fetchFn, calls } = fakeFetch(() =>
      jsonResponse({ data: [], meta: { nextCursor: "next-1", hasMore: true } }),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    const page = await client.getListPage<Bill>("/v1/bills", {
      limit: 2,
      cursor: "abc",
      status: "OPEN",
      tableId: null,
    });

    expect(page.meta.nextCursor).toBe("next-1");
    expect(calls[0]?.url).toBe(
      "http://localhost:3000/v1/bills?limit=2&cursor=abc&status=OPEN",
    );
  });

  it("reports status and x-request-id through onResponse", async () => {
    const seen: Array<{ status: number; requestId?: string }> = [];
    const { fetchFn } = fakeFetch(() =>
      jsonResponse({ ok: true }, 200, { "x-request-id": "req-42" }),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
      onResponse: (meta) => seen.push(meta),
    });

    await client.get("/v1/billing/plans");

    expect(seen).toEqual([{ status: 200, requestId: "req-42" }]);
  });
});

describe("ApiClient mutation headers", () => {
  it("sends the caller-owned Idempotency-Key unchanged", async () => {
    const { fetchFn, calls } = fakeFetch(() =>
      jsonResponse({ id: "bill-1", status: "CLOSED" }),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });
    const key = createIdempotencyKey();

    await client.post(
      "/v1/bills/bill-1/close",
      { paymentMethod: "CASH" },
      { idempotencyKey: key },
    );

    expect(key).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(headerOf(calls[0]!, "Idempotency-Key")).toBe(key);
  });

  it("generates a different idempotency key per call", () => {
    expect(createIdempotencyKey()).not.toBe(createIdempotencyKey());
  });

  it("falls back to getRandomValues when randomUUID is unavailable", () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      bytes.fill(7);
      return bytes;
    });
    vi.stubGlobal("crypto", { getRandomValues });

    const key = createIdempotencyKey();

    expect(key).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(getRandomValues).toHaveBeenCalledTimes(1);
  });

  it("sends If-Match with the bill version", async () => {
    const { fetchFn, calls } = fakeFetch(() => jsonResponse({ id: "bill-1" }));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    await client.patch(
      "/v1/bills/bill-1/move",
      { tableId: "table-2" },
      { ifMatch: 7 },
    );

    expect(headerOf(calls[0]!, "If-Match")).toBe("7");
  });
});

describe("ApiClient error mapping", () => {
  it("maps the backend error envelope to a typed ApiError", async () => {
    const { fetchFn } = fakeFetch(() =>
      jsonResponse(
        {
          error: {
            code: "VERSION_CONFLICT",
            message: "The bill changed since you loaded it.",
            details: { bill: { id: "bill-1", version: 9 } },
            requestId: "req-409",
          },
        },
        409,
      ),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    const failure = await client
      .get("/v1/bills/bill-1")
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    const apiError = failure as ApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.code).toBe("VERSION_CONFLICT");
    expect(apiError.requestId).toBe("req-409");
    expect(apiError.details).toEqual({ bill: { id: "bill-1", version: 9 } });
  });

  it("preserves validation details from the envelope", async () => {
    const details = [
      { field: "email", code: "IS_EMAIL", message: "must be an email" },
    ];
    const { fetchFn } = fakeFetch(() =>
      jsonResponse(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Validation failed",
            details,
          },
        },
        400,
      ),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    const failure = await client
      .post("/v1/auth/register", {})
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).code).toBe("VALIDATION_FAILED");
    expect((failure as ApiError).details).toEqual(details);
  });

  it("maps a non-envelope 500 response to INTERNAL_ERROR", async () => {
    const { fetchFn } = fakeFetch(
      () =>
        new Response("boom", {
          status: 500,
          headers: { "x-request-id": "req-500" },
        }),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    const failure = await client
      .get("/v1/bills")
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).code).toBe("INTERNAL_ERROR");
    expect((failure as ApiError).status).toBe(500);
    expect((failure as ApiError).requestId).toBe("req-500");
  });

  it("wraps a network failure in ApiNetworkError with the original cause", async () => {
    const cause = new TypeError("fetch failed");
    const { fetchFn } = fakeFetch(() => Promise.reject(cause));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });

    const failure = await client
      .get("/v1/bills")
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiNetworkError);
    expect((failure as ApiNetworkError).cause).toBe(cause);
  });

  it("propagates AbortError untouched instead of wrapping it", async () => {
    const abortError = new DOMException(
      "The operation was aborted.",
      "AbortError",
    );
    const { fetchFn, calls } = fakeFetch(() => Promise.reject(abortError));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetchFn,
    });
    const controller = new AbortController();
    controller.abort();

    const failure = await client
      .get("/v1/bills", { signal: controller.signal })
      .catch((error: unknown) => error);

    expect(failure).toBe(abortError);
    expect(calls[0]?.init.signal).toBe(controller.signal);
  });
});
