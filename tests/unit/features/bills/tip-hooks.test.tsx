// @vitest-environment jsdom
/*
 * Tip hooks (Web PLAN 23.1): exact requests (Idempotency-Key, If-Match, body),
 * the seeded bill detail/total on add, the returned bill on void, and the
 * 409 BILL_NOT_OPEN refusal. Shapes come from docs/openapi.json.
 */
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { useAddBillTip } from "@/features/bills/hooks/use-add-bill-tip";
import { useVoidBillTip } from "@/features/bills/hooks/use-void-bill-tip";
import { billKeys } from "@/features/bills/keys";
import { createApiClient } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";
const V1 = `${API}/v1`;
const BUSINESS_ID = "business-1";
const BILL_ID = "bill-1";

const billFixture = {
  id: BILL_ID,
  tableId: "table-1",
  status: "OPEN",
  tips: [],
  tipTotalKurus: 0,
} as unknown as Bill;

let queryClient: QueryClient;
beforeAll(() => server.listen());
beforeEach(() => {
  queryClient = createQueryClient();
  queryClient.setQueryData(billKeys.detail(BUSINESS_ID, BILL_ID), billFixture);
  queryClient.setQueryData(billKeys.list(BUSINESS_ID), {
    data: [],
    meta: { nextCursor: null, hasMore: false },
  });
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function render<T>(hook: (options: object) => T) {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  const client = createApiClient({
    baseUrl: API,
    getAccessToken: () => manager.getAccessToken(),
  });
  return renderHook(() => hook({ client, manager, businessId: BUSINESS_ID }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  }).result;
}

const detail = () =>
  queryClient.getQueryData<Bill>(billKeys.detail(BUSINESS_ID, BILL_ID));

describe("useAddBillTip", () => {
  it("sends the amount, method, If-Match and an idempotency key", async () => {
    let captured: { headers: Headers; body: unknown } | undefined;
    // The backend answers the whole bill, not the new tip.
    const updated = {
      ...billFixture,
      version: 4,
      tips: [{ id: "tip-new", amountKurus: 500, method: "CASH" }],
      tipTotalKurus: 500,
    };
    server.use(
      http.post(`${V1}/bills/${BILL_ID}/tips`, async ({ request }) => {
        captured = { headers: request.headers, body: await request.json() };
        return HttpResponse.json(updated, { status: 201 });
      }),
    );

    const result = render(useAddBillTip);
    await act(async () => {
      await result.current.mutateAsync({
        billId: BILL_ID,
        amountKurus: 500,
        method: "CASH",
        version: 3,
      });
    });

    expect(captured?.body).toEqual({ amountKurus: 500, method: "CASH" });
    expect(captured?.headers.get("idempotency-key")).toBeTruthy();
    expect(Number(captured?.headers.get("if-match"))).toBe(3);
    expect(detail()?.tips).toEqual([
      expect.objectContaining({ id: "tip-new", amountKurus: 500 }),
    ]);
    expect(detail()?.tipTotalKurus).toBe(500);
    expect(
      queryClient.getQueryState(billKeys.list(BUSINESS_ID))?.isInvalidated,
    ).toBe(true);
  });

  it("repeats a lost request with the same key", async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post(`${V1}/bills/${BILL_ID}/tips`, ({ request }) => {
        keys.push(request.headers.get("idempotency-key"));
        return keys.length === 1
          ? HttpResponse.error()
          : HttpResponse.json(billFixture, { status: 201 });
      }),
    );
    const result = render(useAddBillTip);
    const input = { billId: BILL_ID, amountKurus: 500, version: 3 };

    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toBeTruthy();
      await result.current.mutateAsync(input);
    });

    expect(keys[1]).toBe(keys[0]);
  });

  it("refuses a closed bill with BILL_NOT_OPEN", async () => {
    server.use(
      http.post(`${V1}/bills/${BILL_ID}/tips`, () =>
        HttpResponse.json(
          { error: { code: "BILL_NOT_OPEN", message: "Closed." } },
          { status: 409 },
        ),
      ),
    );
    const result = render(useAddBillTip);
    await act(async () => {
      await expect(
        result.current.mutateAsync({ billId: BILL_ID, amountKurus: 100 }),
      ).rejects.toMatchObject({ status: 409, code: "BILL_NOT_OPEN" });
    });
  });
});

describe("useVoidBillTip", () => {
  it("sends the reason, replaces the detail with the returned bill", async () => {
    const updated = {
      ...billFixture,
      version: 4,
      tips: [
        {
          id: "tip-1",
          billId: BILL_ID,
          amountKurus: 500,
          method: "CASH",
          voidedAt: "2026-01-01T11:35:00.000Z",
          voidReason: "Changed mind",
        },
      ],
      tipTotalKurus: 0,
    };
    let captured: { headers: Headers; body: unknown } | undefined;
    server.use(
      http.post(
        `${V1}/bills/${BILL_ID}/tips/tip-1/void`,
        async ({ request }) => {
          captured = { headers: request.headers, body: await request.json() };
          return HttpResponse.json(updated);
        },
      ),
    );

    const result = render(useVoidBillTip);
    await act(async () => {
      await result.current.mutateAsync({
        billId: BILL_ID,
        tipId: "tip-1",
        reason: "Changed mind",
        version: 3,
      });
    });

    expect(captured?.body).toEqual({ reason: "Changed mind" });
    expect(captured?.headers.get("idempotency-key")).toBeTruthy();
    expect(Number(captured?.headers.get("if-match"))).toBe(3);
    await waitFor(() => expect(detail()).toEqual(updated));
  });
});
