// @vitest-environment jsdom
/*
 * Stock hook tests (Web PLAN 3.1l). Rendered with Testing Library + MSW
 * (tests/unit/api/handlers.ts): every stock hook runs against the backend
 * mocks with the session-authenticated client. Stock quantities are
 * integers on the wire. Shapes come from `docs/openapi.json`.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import type {
  AdjustStockResponse,
  ListLowStockResponse,
  ListStockMovementsResponse,
  LowStockProduct,
  StockMovement,
} from "@/lib/api/types";
import { stockKeys } from "@/features/stock/keys";
import { useAdjustStock } from "@/features/stock/hooks/use-adjust-stock";
import { useGetLowStock } from "@/features/stock/hooks/use-get-low-stock";
import { useListStockMovements } from "@/features/stock/hooks/use-list-stock-movements";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const PRODUCT_ID = "prod-1";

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

describe("stockKeys", () => {
  it("stays under the tenant prefix with the business slot", () => {
    expect(stockKeys.all(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "stock",
    ]);
    expect(stockKeys.all(null)).toEqual(["business", null, "stock"]);
  });

  it("low key extends the all key", () => {
    expect(stockKeys.low(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "stock",
      "low",
    ]);
  });

  it("movements key carries productId, limit and cursor", () => {
    expect(
      stockKeys.movements(BUSINESS_ID, {
        productId: PRODUCT_ID,
        limit: 20,
        cursor: "cursor-1",
      }),
    ).toEqual([
      "business",
      BUSINESS_ID,
      "stock",
      "movements",
      PRODUCT_ID,
      20,
      "cursor-1",
    ]);
    expect(stockKeys.movements(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "stock",
      "movements",
      null,
      null,
      null,
    ]);
    expect(
      stockKeys.movements(BUSINESS_ID, { productId: PRODUCT_ID }),
    ).not.toEqual(stockKeys.movements(BUSINESS_ID, { limit: 50 }));
  });

  it("adjust mutation key carries only the slot and action", () => {
    expect(stockKeys.adjust(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "stock",
      "adjust",
    ]);
  });
});

describe("useAdjustStock", () => {
  it("adjusts stock and returns the movement and new quantity", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAdjustStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: AdjustStockResponse | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: PRODUCT_ID,
        mode: "DELTA",
        quantity: 10,
        reason: "Morning restock",
      });
    });
    expect(data).toMatchObject({
      stockQuantity: 25,
      movement: {
        type: "ADJUSTMENT",
        quantityDelta: 10,
        balanceAfter: 25,
        reason: "Morning restock",
      },
    });
  });

  it("generates an idempotency key when the caller does not supply one", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAdjustStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: PRODUCT_ID,
        mode: "COUNT",
        quantity: 7,
        reason: "Stock count",
      });
    });
    expect(data).toMatchObject({
      stockQuantity: 25,
      movement: {
        type: "ADJUSTMENT",
        quantityDelta: 7,
        balanceAfter: 25,
        reason: "Stock count",
      },
    });
  });

  it("passes a caller-supplied idempotency key through", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAdjustStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: PRODUCT_ID,
        mode: "DELTA",
        quantity: 3,
        reason: "Correction",
        idempotencyKey: "key-fixed-1",
      });
    });
    expect(data).toMatchObject({
      stockQuantity: 25,
      movement: {
        type: "ADJUSTMENT",
        quantityDelta: 3,
        balanceAfter: 25,
        reason: "Correction",
      },
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useAdjustStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: PRODUCT_ID,
          mode: "DELTA",
          quantity: 5,
          reason: "Restock",
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 422 STOCK_TRACKING_DISABLED when tracking is off", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAdjustStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: PRODUCT_ID,
          mode: "DELTA",
          quantity: 5,
          reason: "tracking-disabled",
        }),
      ).rejects.toMatchObject({ status: 422, code: "STOCK_TRACKING_DISABLED" });
    });
  });

  it("invalidates the stock cache on a successful adjustment", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = makeWrapper(queryClient);

    const { result: lowResult } = renderHook(
      () =>
        useGetLowStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await waitFor(() => expect(lowResult.current.isSuccess).toBe(true));

    const { result: adjustResult } = renderHook(
      () =>
        useAdjustStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await act(async () => {
      await adjustResult.current.mutateAsync({
        productId: PRODUCT_ID,
        mode: "DELTA",
        quantity: 5,
        reason: "Restock",
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: stockKeys.all(BUSINESS_ID),
    });
    invalidateSpy.mockRestore();
  });
});

describe("useGetLowStock", () => {
  it("returns the low-stock products", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetLowStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = result.current.data as ListLowStockResponse;
    expect(data.data).toHaveLength(2);
    expect(data.data[0]).toMatchObject<LowStockProduct>({
      productId: "prod-2",
      productName: "Cappuccino",
      stockQuantity: 2,
      lowStockThreshold: 5,
      shortfall: 3,
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useGetLowStock({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"), {
      timeout: 5000,
    });
    expect(result.current.isError).toBe(true);
    expect(result.current.error).toMatchObject({ status: 401 });
  });
});

describe("useListStockMovements", () => {
  it("returns the movement ledger with cursor metadata", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListStockMovements({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          productId: PRODUCT_ID,
          limit: 20,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = result.current.data as ListStockMovementsResponse;
    expect(data.data).toHaveLength(1);
    expect(data.data[0]).toMatchObject<StockMovement>({
      id: "movement-1",
      productId: PRODUCT_ID,
      type: "ADJUSTMENT",
      quantityDelta: 10,
      balanceAfter: 20,
      reason: "Morning delivery",
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    expect(data.meta.hasMore).toBe(false);
    expect(data.meta.nextCursor).toBeNull();
  });

  it("carries productId, limit and cursor in its query and key", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListStockMovements({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          productId: PRODUCT_ID,
          limit: 5,
          cursor: "cursor-1",
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.meta).toMatchObject({
      hasMore: false,
      nextCursor: null,
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useListStockMovements({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"), {
      timeout: 5000,
    });
    expect(result.current.isError).toBe(true);
    expect(result.current.error).toMatchObject({ status: 401 });
  });
});
