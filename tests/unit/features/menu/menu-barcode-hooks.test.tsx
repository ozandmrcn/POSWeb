// @vitest-environment jsdom
/*
 * Product barcode hook tests (Web PLAN 3.1k). Every barcode hook runs
 * against the MSW mocks at the backend origin through the real fetch path
 * (tests/unit/api/handlers.ts): the lookup returns a product for a known
 * barcode, 404 for an unknown or foreign code and 400 for a malformed GTIN;
 * attach and detach return the product with its updated `barcodes[]`; every
 * mutation invalidates the tenant's cached product entries. Shapes come from
 * `docs/openapi.json`.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { menuKeys } from "@/features/menu/keys";
import { useAttachProductBarcode } from "@/features/menu/hooks/use-attach-product-barcode";
import { useDetachProductBarcode } from "@/features/menu/hooks/use-detach-product-barcode";
import { useGetProductByBarcode } from "@/features/menu/hooks/use-get-product-by-barcode";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const TOO_LONG_CODE = "1".repeat(65);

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

function makeWrapper(
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: 0 } } }),
) {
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

describe("menuKeys.barcodes", () => {
  it("keeps every barcode key under the tenant prefix", () => {
    expect(menuKeys.products.barcodes.attach(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "menu",
      "products",
      "barcodes",
      "attach",
    ]);
    expect(menuKeys.products.barcodes.detach(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "menu",
      "products",
      "barcodes",
      "detach",
    ]);
    expect(
      menuKeys.products.barcodes.lookup(BUSINESS_ID, "8690123456789"),
    ).toEqual([
      "business",
      BUSINESS_ID,
      "menu",
      "products",
      "barcodes",
      "lookup",
      "8690123456789",
    ]);
    expect(menuKeys.products.barcodes.lookup(null, "8690123456789")).toEqual([
      "business",
      null,
      "menu",
      "products",
      "barcodes",
      "lookup",
      "8690123456789",
    ]);
  });

  it("distinguishes codes in lookup keys", () => {
    expect(
      menuKeys.products.barcodes.lookup(BUSINESS_ID, "8690123456789"),
    ).not.toEqual(
      menuKeys.products.barcodes.lookup(BUSINESS_ID, "8690123456796"),
    );
  });
});

describe("useGetProductByBarcode", () => {
  it("returns the product for a known active barcode", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetProductByBarcode("8690123456789", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: "prod-1",
      name: "Latte",
      isActive: true,
      barcodes: ["8690123456789"],
    });
  });

  it("returns 404 for an unknown or foreign barcode", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetProductByBarcode("0000000000000", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it("returns 400 for a malformed GTIN", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetProductByBarcode(TOO_LONG_CODE, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 400 });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useGetProductByBarcode("8690123456789", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 401 });
  });

  it("stays disabled without a code", () => {
    const manager = signedInManager();
    const disabled = renderHook(
      () => useGetProductByBarcode(undefined, { manager }),
      { wrapper: makeWrapper() },
    );

    expect(disabled.result.current.fetchStatus).toBe("idle");
    expect(disabled.result.current.data).toBeUndefined();
    expect(disabled.result.current.isSuccess).toBe(false);
  });
});

describe("useAttachProductBarcode", () => {
  it("attaches a barcode and returns the updated product", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAttachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: "prod-1",
        code: "8690123456796",
      });
    });
    expect(data).toMatchObject({
      id: "prod-1",
      name: "Latte",
      barcodes: ["8690123456789", "8690123456796"],
    });
  });

  it("attaching an already present barcode leaves barcodes unchanged", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAttachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: "prod-1",
        code: "8690123456789",
      });
    });
    expect(data).toMatchObject({
      id: "prod-1",
      barcodes: ["8690123456789"],
    });
  });

  it("invalidates the cached product entries on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const detailKey = menuKeys.products.detail(BUSINESS_ID, "prod-1");
    const listKey = menuKeys.products.list(BUSINESS_ID, { isActive: true });
    queryClient.setQueryData(detailKey, { id: "prod-1", name: "Latte" });
    queryClient.setQueryData(listKey, {
      data: [{ id: "prod-1" }],
      meta: { nextCursor: null, hasMore: false },
    });
    const { result } = renderHook(
      () =>
        useAttachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    await act(async () => {
      await result.current.mutateAsync({
        productId: "prod-1",
        code: "8690123456796",
      });
    });

    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useAttachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: "prod-1",
          code: "8690123456789",
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 404 for an unknown product", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAttachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: "prod-unknown",
          code: "8690123456789",
        }),
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  it("rejects with 400 for a malformed code", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useAttachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: "prod-1",
          code: TOO_LONG_CODE,
        }),
      ).rejects.toMatchObject({ status: 400 });
    });
  });
});

describe("useDetachProductBarcode", () => {
  it("detaches a barcode and returns the updated product", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDetachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: "prod-1",
        code: "8690123456789",
      });
    });
    expect(data).toMatchObject({
      id: "prod-1",
      name: "Latte",
      barcodes: [],
    });
  });

  it("detaching an absent barcode leaves barcodes unchanged", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDetachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: "prod-2",
        code: "8690123456789",
      });
    });
    expect(data).toMatchObject({
      id: "prod-2",
      barcodes: ["8690123456796"],
    });
  });

  it("invalidates the cached product entries on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const detailKey = menuKeys.products.detail(BUSINESS_ID, "prod-1");
    const listKey = menuKeys.products.list(BUSINESS_ID);
    queryClient.setQueryData(detailKey, { id: "prod-1", name: "Latte" });
    queryClient.setQueryData(listKey, {
      data: [{ id: "prod-1" }],
      meta: { nextCursor: null, hasMore: false },
    });
    const { result } = renderHook(
      () =>
        useDetachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    await act(async () => {
      await result.current.mutateAsync({
        productId: "prod-1",
        code: "8690123456789",
      });
    });

    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useDetachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: "prod-1",
          code: "8690123456789",
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 404 for an unknown product", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDetachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: "prod-unknown",
          code: "8690123456789",
        }),
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  it("rejects with 400 for a malformed code", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDetachProductBarcode({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          productId: "prod-1",
          code: TOO_LONG_CODE,
        }),
      ).rejects.toMatchObject({ status: 400 });
    });
  });
});
