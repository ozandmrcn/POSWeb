// @vitest-environment jsdom
/*
 * Bill hook tests (Web PLAN 3.1f). Rendered with Testing Library + MSW
 * (tests/unit/api/handlers.ts): every bill hook runs against the backend
 * mocks with the session-authenticated client. Money stays integer
 * kurus on the wire and is only formatted at display time. Shapes come
 * from `docs/openapi.json`.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import { billKeys } from "@/features/bills/keys";
import { useAddBillItem } from "@/features/bills/hooks/use-add-bill-item";
import { useApplyBillDiscount } from "@/features/bills/hooks/use-apply-bill-discount";
import { useCancelBill } from "@/features/bills/hooks/use-cancel-bill";
import { useCloseBill } from "@/features/bills/hooks/use-close-bill";
import { useGetBill } from "@/features/bills/hooks/use-get-bill";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { useMoveBill } from "@/features/bills/hooks/use-move-bill";
import { useOpenBill } from "@/features/bills/hooks/use-open-bill";
import { useRecordBillPayment } from "@/features/bills/hooks/use-record-bill-payment";
import { useRemoveBillDiscount } from "@/features/bills/hooks/use-remove-bill-discount";
import { useRemoveBillItem } from "@/features/bills/hooks/use-remove-bill-item";
import { useBulkRemoveBillItems } from "@/features/bills/hooks/use-bulk-remove-bill-items";
import { useSendBill } from "@/features/bills/hooks/use-send-bill";
import { useVoidBillPayment } from "@/features/bills/hooks/use-void-bill-payment";
import { useListBillLogs } from "@/features/bills/hooks/use-list-bill-logs";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const BILL_ID = "bill-1";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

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

describe("billKeys", () => {
  it("stays under the tenant prefix with the business slot in every key", () => {
    expect(billKeys.detail(BUSINESS_ID, BILL_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "bills",
      "detail",
      BILL_ID,
    ]);
    expect(billKeys.list(null)).toEqual([
      "business",
      null,
      "bills",
      "list",
      // cursor, limit, status, tableId, billType, fiscal, from, to,
      // orderPhase, sort, actorUserId, paymentMethod, dateField
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(billKeys.open(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "bills",
      "open",
    ]);
    expect(billKeys.payment.record(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "bills",
      "payment",
      "record",
    ]);
  });

  it("keeps list pages and filters apart in the key", () => {
    expect(billKeys.list(BUSINESS_ID, { status: "OPEN" })).not.toEqual(
      billKeys.list(BUSINESS_ID, { status: "CLOSED" }),
    );
    expect(billKeys.list(BUSINESS_ID, { tableId: "table-1" })).not.toEqual(
      billKeys.list(BUSINESS_ID),
    );
  });
});

describe("bill read hooks", () => {
  it("useListBills returns the bills", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListBills({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data.map((b) => b.id)).toEqual([BILL_ID]);
    expect(result.current.data?.meta.hasMore).toBe(false);
    expect(result.current.data?.data[0]?.billType).toBe("DINE_IN");
  });

  it("useListBills supports billType and fiscal query params in its key", () => {
    const byType = billKeys.list(BUSINESS_ID, { billType: "DINE_IN" });
    const byFiscal = billKeys.list(BUSINESS_ID, { fiscal: "missing" });
    expect(byType[8]).toBe("DINE_IN");
    expect(byType[9]).toBeNull();
    expect(byFiscal[8]).toBeNull();
    expect(byFiscal[9]).toBe("missing");
    expect(byType).not.toEqual(byFiscal);
  });

  it("useGetBill returns one bill and stays disabled without an id", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetBill(BILL_ID, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );
    const disabled = renderHook(() => useGetBill(null, { manager }), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: BILL_ID,
      tableId: "table-1",
      billType: "DINE_IN",
      status: "OPEN",
      version: 1,
      totalKurus: 19000,
    });
    expect(disabled.result.current.fetchStatus).toBe("idle");
  });
});

describe("useSendBill", () => {
  it("sends the bill with its version and returns station-grouped ticket lines", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useSendBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let response: Awaited<ReturnType<typeof result.current.mutateAsync>>;
    await act(async () => {
      response = await result.current.mutateAsync({
        billId: BILL_ID,
        version: 1,
        idempotencyKey: "send-ticket-key-0000000001",
      });
    });

    expect(response!.stations[0]).toMatchObject({
      station: "KITCHEN",
      items: [{ productName: "Mock coffee", quantity: 2 }],
    });
    expect(response!.bill).toMatchObject({ id: BILL_ID, version: 2 });
  });
});

describe("bill mutation hooks", () => {
  it("useOpenBill opens a bill and returns it", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useOpenBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        tableId: "table-1",
        billType: "DINE_IN",
        label: "Walk-in customer",
      });
    });
    expect(data).toMatchObject({
      id: "bill-new",
      billType: "DINE_IN",
      status: "OPEN",
      totalKurus: 0,
    });
  });

  it("defaults a table bill to DINE_IN when the table screen omits the type", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useOpenBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await expect(
      act(async () => result.current.mutateAsync({ tableId: "table-1" })),
    ).resolves.toMatchObject({ billType: "DINE_IN" });
  });

  it("useOpenBill rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useOpenBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ tableId: "table-1" }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("useAddBillItem adds a line and returns the updated bill", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const { result } = renderHook(
      () =>
        useAddBillItem({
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
        barcode: "8690123456789",
        quantity: 1,
        note: "extra hot",
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      billType: "DINE_IN",
      version: 2,
      totalKurus: 28500,
    });
    expect((data as Bill).items).toHaveLength(2);
    expect(
      queryClient.getQueryData(billKeys.detail(BUSINESS_ID, BILL_ID)),
    ).toBe(data);
  });

  it("useRemoveBillItem removes a line and resolves undefined", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRemoveBillItem({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown = "unset";
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        itemId: "item-1",
      });
    });
    expect(data).toBeUndefined();
  });

  it("useBulkRemoveBillItems sends item ids and stores the returned bill", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const detailKey = billKeys.detail(BUSINESS_ID, BILL_ID);
    let body: unknown;
    let ifMatch: string | null = null;
    let idempotencyKey: string | null = null;
    server.use(
      http.post(
        `${API_BASE}/v1/bills/${BILL_ID}/items/bulk-remove`,
        async ({ request }) => {
          body = await request.json();
          ifMatch = request.headers.get("If-Match");
          idempotencyKey = request.headers.get("Idempotency-Key");
          return HttpResponse.json({
            id: BILL_ID,
            tableId: "table-1",
            billType: "DINE_IN",
            status: "OPEN",
            paymentMethod: null,
            currency: "TRY",
            version: 4,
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
        },
      ),
    );
    const { result } = renderHook(
      () =>
        useBulkRemoveBillItems({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    let data: Bill | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        itemIds: ["item-1", "item-2"],
        version: 3,
        idempotencyKey: "bulk-remove-test-001",
      });
    });

    expect(body).toEqual({ itemIds: ["item-1", "item-2"] });
    expect(ifMatch).toBe("3");
    expect(idempotencyKey).toBe("bulk-remove-test-001");
    expect(data?.version).toBe(4);
    expect(queryClient.getQueryData(detailKey)).toEqual(data);
  });

  it("useMoveBill moves a bill to another table and invalidates the cache", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const detailKey = billKeys.detail(BUSINESS_ID, BILL_ID);
    const listKey = billKeys.list(BUSINESS_ID);
    queryClient.setQueryData(detailKey, { id: BILL_ID, tableId: "table-1" });
    queryClient.setQueryData(listKey, {
      data: [{ id: BILL_ID }],
      meta: { nextCursor: null, hasMore: false },
    });
    const { result } = renderHook(
      () =>
        useMoveBill({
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
        tableId: "table-2",
        version: 1,
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      tableId: "table-2",
      version: 2,
    });
    expect(queryClient.getQueryData(detailKey)).toMatchObject({
      id: BILL_ID,
      tableId: "table-2",
      version: 2,
    });
    expect(
      queryClient.getQueryData<{ data: Array<{ tableId?: string }> }>(listKey)
        ?.data[0],
    ).toMatchObject({
      id: BILL_ID,
      tableId: "table-2",
      version: 2,
    });
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it("useCancelBill cancels a bill with a reason", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCancelBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        reason: "Customer left",
        version: 1,
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      status: "CANCELLED",
      cancellationReason: "Customer left",
    });
  });

  it("useCloseBill closes a fully paid bill", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCloseBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        paymentMethod: "CASH",
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      status: "CLOSED",
      paymentMethod: "CASH",
      remainingTotalKurus: 0,
    });
  });

  it("omits the legacy payment method when recorded payments already settle the bill", async () => {
    let requestBody: Record<string, unknown> | null = null;
    server.use(
      http.post(`${API_BASE}/v1/bills/:billId/close`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          id: BILL_ID,
          status: "CLOSED",
          remainingTotalKurus: 0,
        });
      }),
    );
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCloseBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await result.current.mutateAsync({ billId: BILL_ID });
    });

    expect(requestBody).toEqual({});
  });

  it("useApplyBillDiscount applies a discount", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useApplyBillDiscount({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        percentBasisPoints: 1000,
        reason: "Loyalty",
        version: 1,
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      version: 2,
      discountTotalKurus: 1900,
      totalKurus: 17100,
    });
  });

  it("useRemoveBillDiscount removes a discount", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRemoveBillDiscount({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        discountId: "discount-1",
        version: 1,
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      discountTotalKurus: 0,
      totalKurus: 19000,
    });
  });

  it("useRecordBillPayment records a payment part", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const { result } = renderHook(
      () =>
        useRecordBillPayment({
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
        method: "CASH",
        amountKurus: 5000,
        version: 1,
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      version: 2,
      paidTotalKurus: 5000,
      remainingTotalKurus: 14000,
    });
    expect(
      queryClient.getQueryData(billKeys.detail(BUSINESS_ID, BILL_ID)),
    ).toBe(data);
  });

  it("useVoidBillPayment voids a payment", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useVoidBillPayment({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        paymentId: "payment-1",
        reason: "Recorded twice",
        version: 1,
      });
    });
    expect(data).toMatchObject({
      id: BILL_ID,
      paidTotalKurus: 0,
      remainingTotalKurus: 19000,
    });
  });

  describe("useListBillLogs", () => {
    it("keeps logs under the tenant prefix with cursor and limit in the key", () => {
      expect(billKeys.logs(BUSINESS_ID, BILL_ID)).toEqual([
        "business",
        BUSINESS_ID,
        "bills",
        "logs",
        BILL_ID,
        null,
        null,
      ]);
      expect(
        billKeys.logs(BUSINESS_ID, BILL_ID, { cursor: "page-2", limit: 25 }),
      ).toEqual([
        "business",
        BUSINESS_ID,
        "bills",
        "logs",
        BILL_ID,
        "page-2",
        25,
      ]);
    });

    it("returns the first page of bill audit logs", async () => {
      const manager = signedInManager();
      const { result } = renderHook(
        () =>
          useListBillLogs({
            client: authenticatedClient(manager),
            manager,
            businessId: BUSINESS_ID,
            billId: BILL_ID,
          }),
        { wrapper: makeWrapper() },
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(result.current.data?.data).toHaveLength(3);
      expect(result.current.data?.data[0]!.action).toBe("BILL_OPENED");
      expect(result.current.data?.data[1]!.action).toBe("ITEM_ADDED");
      expect(result.current.data?.data[2]!.action).toBe("BILL_CLOSED");
      expect(result.current.data?.meta.hasMore).toBe(false);
    });

    it("sends cursor and limit to the backend", async () => {
      let cursor: string | null = null;
      let limit: string | null = null;
      server.use(
        http.get(
          `${API_BASE}/v1/bills/${BILL_ID}/logs`,
          async ({ request }) => {
            const url = new URL(request.url);
            cursor = url.searchParams.get("cursor");
            limit = url.searchParams.get("limit");
            return HttpResponse.json({
              data: [],
              meta: { nextCursor: null, hasMore: false },
            });
          },
        ),
      );

      const manager = signedInManager();
      renderHook(
        () =>
          useListBillLogs({
            client: authenticatedClient(manager),
            manager,
            businessId: BUSINESS_ID,
            billId: BILL_ID,
            cursor: "page-2",
            limit: 25,
          }),
        { wrapper: makeWrapper() },
      );

      await waitFor(() => expect(cursor).toBe("page-2"));
      expect(limit).toBe("25");
    });

    it("loads the next page when the cursor changes", async () => {
      const manager = signedInManager();
      const { result: firstResult } = renderHook(
        () =>
          useListBillLogs({
            client: authenticatedClient(manager),
            manager,
            businessId: BUSINESS_ID,
            billId: BILL_ID,
            cursor: undefined,
          }),
        { wrapper: makeWrapper() },
      );
      await waitFor(() => expect(firstResult.current.isSuccess).toBe(true));
      expect(firstResult.current.data?.data).toHaveLength(3);

      const { result: secondResult } = renderHook(
        () =>
          useListBillLogs({
            client: authenticatedClient(manager),
            manager,
            businessId: BUSINESS_ID,
            billId: BILL_ID,
            cursor: "page-2",
          }),
        { wrapper: makeWrapper() },
      );
      await waitFor(() => expect(secondResult.current.isSuccess).toBe(true));
      expect(secondResult.current.data?.data).toHaveLength(3);
    });

    it("rejects with 401 when signed out", async () => {
      const manager = makeManager();
      const { result } = renderHook(
        () =>
          useListBillLogs({
            client: authenticatedClient(manager),
            manager,
            businessId: BUSINESS_ID,
            billId: BILL_ID,
          }),
        { wrapper: makeWrapper() },
      );

      // The query fetches on mount; waitFor covers the async observer update
      // that lands after act() returns.
      // The query client retries a failed query once after ~1s, so the error
      // arrives after the default 1s waitFor timeout.
      await waitFor(
        () => {
          expect(result.current.error).toMatchObject({ status: 401 });
        },
        { timeout: 3000 },
      );
    });

    it("surfaces a 403 from the backend", async () => {
      server.use(
        http.get(
          `${API_BASE}/v1/bills/${BILL_ID}/logs`,
          () =>
            new HttpResponse(
              JSON.stringify({
                error: {
                  code: "FORBIDDEN",
                  message: "Only staff of this business can read bill logs.",
                },
              }),
              { status: 403, headers: { "Content-Type": "application/json" } },
            ),
        ),
      );

      const manager = signedInManager();
      const { result } = renderHook(
        () =>
          useListBillLogs({
            client: authenticatedClient(manager),
            manager,
            businessId: BUSINESS_ID,
            billId: BILL_ID,
          }),
        { wrapper: makeWrapper() },
      );

      // The query client retries a failed query once after ~1s, so the error
      // arrives after the default 1s waitFor timeout.
      await waitFor(
        () => {
          expect(result.current.error).toMatchObject({ status: 403 });
        },
        { timeout: 3000 },
      );
    });

    it("surfaces a 404 when the bill is not found", async () => {
      server.use(
        http.get(
          `${API_BASE}/v1/bills/${BILL_ID}/logs`,
          () =>
            new HttpResponse(
              JSON.stringify({
                error: {
                  code: "NOT_FOUND",
                  message: "Bill not found in this business.",
                },
              }),
              { status: 404, headers: { "Content-Type": "application/json" } },
            ),
        ),
      );

      const manager = signedInManager();
      const { result } = renderHook(
        () =>
          useListBillLogs({
            client: authenticatedClient(manager),
            manager,
            businessId: BUSINESS_ID,
            billId: BILL_ID,
          }),
        { wrapper: makeWrapper() },
      );

      // The query client retries a failed query once after ~1s, so the error
      // arrives after the default 1s waitFor timeout.
      await waitFor(
        () => {
          expect(result.current.error).toMatchObject({ status: 404 });
        },
        { timeout: 3000 },
      );
    });
  });
});
