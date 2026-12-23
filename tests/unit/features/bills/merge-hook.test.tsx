// @vitest-environment jsdom
/*
 * Merge-bill hook tests (Web PLAN 16.9). Runs against MSW with the
 * session-authenticated client, asserting the merge request carries the
 * target bill, the `If-Match` source version and a generated
 * `Idempotency-Key`, and that the bill caches are invalidated on success.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { billKeys } from "@/features/bills/keys";
import { useMergeBill } from "@/features/bills/hooks/use-merge-bill";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const BILL_ID = "bill-1";
const TARGET_BILL_ID = "bill-2";

function makeManager() {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
}

function signedInManager() {
  const manager = makeManager();
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  return manager;
}

function makeWrapper(queryClient = createQueryClient()) {
  return function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function authenticatedClient(manager: SessionManager): ApiClient {
  return createApiClient({
    baseUrl: API_BASE,
    getAccessToken: () => manager.getAccessToken(),
  });
}

function registerMergeHandler(status: number = 200) {
  return server.use(
    http.post(`${API_BASE}/v1/bills/${BILL_ID}/merge`, async ({ request }) => {
      await request.json();
      if (status === 401) {
        return new HttpResponse(
          JSON.stringify({
            error: {
              code: "UNAUTHENTICATED",
              message: "Missing or invalid access token.",
            },
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        );
      }
      return HttpResponse.json({
        id: TARGET_BILL_ID,
        tableId: "table-1",
        billType: "DINE_IN",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 3,
        items: [],
        subtotalKurus: 0,
        discountTotalKurus: 0,
        totalKurus: 0,
        vatTotalKurus: 0,
        paidTotalKurus: 0,
        remainingTotalKurus: 0,
        changeDueKurus: 0,
        discounts: [],
        payments: [],
      });
    }),
  );
}

function capturedRequest() {
  let body: Record<string, unknown> | null = null;
  let ifMatch: string | null = null;
  let idempotencyKey: string | null = null;
  server.use(
    http.post(`${API_BASE}/v1/bills/${BILL_ID}/merge`, async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      ifMatch = request.headers.get("If-Match");
      idempotencyKey = request.headers.get("Idempotency-Key");
      return HttpResponse.json({
        id: TARGET_BILL_ID,
        tableId: "table-1",
        billType: "DINE_IN",
        status: "OPEN",
        paymentMethod: null,
        currency: "TRY",
        version: 3,
        items: [],
        subtotalKurus: 0,
        discountTotalKurus: 0,
        totalKurus: 0,
        vatTotalKurus: 0,
        paidTotalKurus: 0,
        remainingTotalKurus: 0,
        changeDueKurus: 0,
        discounts: [],
        payments: [],
      });
    }),
  );
  return {
    getBody: () => body,
    getIfMatch: () => ifMatch,
    getIdempotencyKey: () => idempotencyKey,
  };
}

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("useMergeBill", () => {
  it("merges the source bill into the target and invalidates the bill caches", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const detailKey = billKeys.detail(BUSINESS_ID, BILL_ID);
    const listKey = billKeys.list(BUSINESS_ID);
    const targetDetailKey = billKeys.detail(BUSINESS_ID, TARGET_BILL_ID);
    queryClient.setQueryData(detailKey, { id: BILL_ID, tableId: "table-1" });
    queryClient.setQueryData(targetDetailKey, { id: TARGET_BILL_ID });
    queryClient.setQueryData(listKey, {
      data: [{ id: BILL_ID }, { id: TARGET_BILL_ID }],
      meta: { nextCursor: null, hasMore: false },
    });

    const { getBody, getIfMatch, getIdempotencyKey } = capturedRequest();

    const { result } = renderHook(
      () =>
        useMergeBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        targetBillId: TARGET_BILL_ID,
        version: 1,
      });
    });

    expect(getBody()).toEqual({ targetBillId: TARGET_BILL_ID });
    expect(getIfMatch()).toBe("1");
    expect(getIdempotencyKey()).not.toBeNull();
    expect(data).toMatchObject({ id: TARGET_BILL_ID, version: 3 });
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(targetDetailKey)?.isInvalidated).toBe(
      true,
    );
  });

  it("sends the target version when supplied", async () => {
    const manager = signedInManager();
    const { getBody } = capturedRequest();

    const { result } = renderHook(
      () =>
        useMergeBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await result.current.mutateAsync({
        billId: BILL_ID,
        targetBillId: TARGET_BILL_ID,
        targetVersion: 2,
        version: 1,
      });
    });

    expect(getBody()).toEqual({
      targetBillId: TARGET_BILL_ID,
      targetVersion: 2,
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    registerMergeHandler(401);

    const { result } = renderHook(
      () =>
        useMergeBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: BILL_ID,
          targetBillId: TARGET_BILL_ID,
          version: 1,
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });
});
