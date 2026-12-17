// @vitest-environment jsdom
/*
 * Menu hook tests (Web PLAN 3.1d). Rendered with Testing Library + MSW
 * (tests/unit/api/handlers.ts): every category, product and product-image
 * hook runs against the backend mocks with the session-authenticated
 * client. The generation tests pin the stable 429/503 error codes, the
 * delete-image test pins the OpenAPI 204/no-body contract, and the
 * invalidation test pins that a mutation marks the tenant's cached
 * product entries stale. Shapes come from `docs/openapi.json`.
 */
/*
 * The upload test uses Node's File, not jsdom's: the MSW fetch
 * interceptor cannot read the bytes of a jsdom Blob ("Vitest cannot read
 * the bytes of a jsdom Blob"), while the browser path is unchanged.
 */
import { File as NodeFile } from "node:buffer";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { menuKeys } from "@/features/menu/keys";
import { useConfirmProductImageFromPreview } from "@/features/menu/hooks/use-confirm-product-image-from-preview";
import { useCreateCategory } from "@/features/menu/hooks/use-create-category";
import { useCreateProduct } from "@/features/menu/hooks/use-create-product";
import { useDeleteCategory } from "@/features/menu/hooks/use-delete-category";
import { useDeleteProduct } from "@/features/menu/hooks/use-delete-product";
import { useDeleteProductImage } from "@/features/menu/hooks/use-delete-product-image";
import { useGenerateProductImage } from "@/features/menu/hooks/use-generate-product-image";
import { useGetCategory } from "@/features/menu/hooks/use-get-category";
import { useGetProduct } from "@/features/menu/hooks/use-get-product";
import { useListCategories } from "@/features/menu/hooks/use-list-categories";
import { useListDefaultProductImages } from "@/features/menu/hooks/use-list-default-product-images";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { useSetDefaultProductImage } from "@/features/menu/hooks/use-set-default-product-image";
import { useUpdateCategory } from "@/features/menu/hooks/use-update-category";
import { useUpdateProduct } from "@/features/menu/hooks/use-update-product";
import { useUploadProductImage } from "@/features/menu/hooks/use-upload-product-image";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";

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

describe("menuKeys", () => {
  it("stays under the tenant prefix with the business slot in every key", () => {
    expect(menuKeys.categories.detail(BUSINESS_ID, "cat-1")).toEqual([
      "business",
      BUSINESS_ID,
      "menu",
      "categories",
      "detail",
      "cat-1",
    ]);
    expect(menuKeys.products.image.upload(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "menu",
      "products",
      "image",
      "upload",
    ]);
    expect(menuKeys.products.list(null)).toEqual([
      "business",
      null,
      "menu",
      "products",
      "list",
      null,
      null,
      null,
      null,
    ]);
  });

  it("keeps list pages and filters apart in the key", () => {
    expect(
      menuKeys.products.list(BUSINESS_ID, { cursor: "page-2" }),
    ).not.toEqual(menuKeys.products.list(BUSINESS_ID));
    expect(
      menuKeys.categories.list(BUSINESS_ID, { isActive: true }),
    ).not.toEqual(menuKeys.categories.list(BUSINESS_ID, { isActive: false }));
    expect(menuKeys.defaultImages.list(BUSINESS_ID, "çay")).not.toEqual(
      menuKeys.defaultImages.list(BUSINESS_ID),
    );
  });
});

describe("category read hooks", () => {
  it("useListCategories returns the categories", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListCategories({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data.map((c) => c.id)).toEqual([
      "cat-1",
      "cat-2",
    ]);
    expect(result.current.data?.meta.hasMore).toBe(false);
  });

  it("useGetCategory returns one category and stays disabled without an id", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetCategory("cat-1", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );
    const disabled = renderHook(() => useGetCategory(null, { manager }), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: "cat-1",
      name: "Hot Drinks",
    });
    expect(disabled.result.current.fetchStatus).toBe("idle");
  });
});

describe("category mutation hooks", () => {
  it("useCreateCategory posts and returns the new category", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateCategory({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        input: { name: "Desserts" },
      });
    });
    expect(data).toMatchObject({ id: "cat-new", name: "Desserts" });
  });

  it("useCreateCategory rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useCreateCategory({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ input: { name: "Desserts" } }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("useUpdateCategory patches name and active flag", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useUpdateCategory({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        categoryId: "cat-1",
        input: { name: "Hot Drinks!", isActive: false },
      });
    });
    expect(data).toMatchObject({
      id: "cat-1",
      name: "Hot Drinks!",
      isActive: false,
    });
  });

  it("useDeleteCategory resolves undefined for the 204 response", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDeleteCategory({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown = "unset";
    await act(async () => {
      data = await result.current.mutateAsync({ categoryId: "cat-1" });
    });
    expect(data).toBeUndefined();
  });
});

describe("product read hooks", () => {
  it("useListProducts returns the products", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListProducts({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          isActive: true,
          categoryId: "cat-1",
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data.map((p) => p.id)).toEqual([
      "prod-1",
      "prod-2",
    ]);
  });

  it("useGetProduct returns one product and stays disabled without an id", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetProduct("prod-1", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );
    const disabled = renderHook(() => useGetProduct(undefined, { manager }), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: "prod-1",
      name: "Latte",
      unitPriceKurus: 9500,
      imageUrl: null,
      barcodes: ["8690123456789"],
      trackStock: false,
      stockQuantity: 0,
      lowStockThreshold: null,
      vatRatePercent: 10,
    });
    expect(disabled.result.current.fetchStatus).toBe("idle");
  });
});

describe("product mutation hooks", () => {
  it("useCreateProduct posts integer kurus and returns the new product", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateProduct({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        input: {
          name: "Espresso",
          unitPriceKurus: 7000,
          vatRatePercent: 10,
          currency: "TRY",
          categoryId: "cat-1",
          trackStock: true,
          stockQuantity: 20,
          lowStockThreshold: null,
        },
      });
    });
    expect(data).toMatchObject({
      id: "prod-new",
      name: "Espresso",
      unitPriceKurus: 7000,
      barcodes: [],
      trackStock: false,
      stockQuantity: 0,
      lowStockThreshold: null,
    });
  });

  it("useUpdateProduct patches and invalidates the cached product entries", async () => {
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
        useUpdateProduct({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        productId: "prod-1",
        input: { name: "Latte Grande", unitPriceKurus: 11000 },
      });
    });

    expect(data).toMatchObject({ name: "Latte Grande", unitPriceKurus: 11000 });
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it("useDeleteProduct resolves undefined for the 204 response", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDeleteProduct({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown = "unset";
    await act(async () => {
      data = await result.current.mutateAsync({ productId: "prod-1" });
    });
    expect(data).toBeUndefined();
  });
});

describe("product image hooks", () => {
  it("useUploadProductImage puts the file and returns the product with its image", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useUploadProductImage({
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
        // Node's File is not structurally identical to jsdom's DOM File
        // in the type system, but it is the only File MSW can read here.
        file: new NodeFile(["fake-jpeg"], "latte.jpg", {
          type: "image/jpeg",
        }) as unknown as File,
      });
    });
    expect(data).toMatchObject({ id: "prod-1" });
    expect((data as { imageUrl: string }).imageUrl).toContain("prod-1.jpg");
  });

  it("useSetDefaultProductImage assigns a library image", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useSetDefaultProductImage({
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
        input: { id: "latte" },
      });
    });
    expect((data as { imageUrl: string }).imageUrl).toContain("latte.png");
  });

  it("useConfirmProductImageFromPreview attaches the generated preview", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useConfirmProductImageFromPreview({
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
        input: { previewId: "preview-1" },
      });
    });
    expect((data as { imageUrl: string }).imageUrl).toContain("preview-1.jpg");
  });

  it("useDeleteProductImage resolves undefined for the 204 response", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDeleteProductImage({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown = "unset";
    await act(async () => {
      data = await result.current.mutateAsync({ productId: "prod-1" });
    });
    expect(data).toBeUndefined();
  });

  it("useListDefaultProductImages returns the library filtered by query", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListDefaultProductImages({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          query: "çay",
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data.map((i) => i.id)).toEqual(["cay"]);
  });

  it("useListDefaultProductImages returns the library without query", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListDefaultProductImages({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data.map((i) => i.id)).toEqual([
      "cay",
      "latte",
    ]);
  });
});

describe("useGenerateProductImage", () => {
  it("returns the preview for a normal prompt", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGenerateProductImage({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({ input: { prompt: "Latte" } });
    });
    expect(data).toMatchObject({ previewId: "preview-1" });
    expect((data as { previewUrl: string }).previewUrl).toContain(
      "preview-1.jpg",
    );
  });

  it("surfaces 429 IMAGE_GENERATION_LIMIT_EXCEEDED as a typed error", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGenerateProductImage({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ input: { prompt: "ratelimit" } }),
      ).rejects.toMatchObject({
        status: 429,
        code: "IMAGE_GENERATION_LIMIT_EXCEEDED",
      });
    });
  });

  it("surfaces 503 FEATURE_DISABLED as a typed error", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGenerateProductImage({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ input: { prompt: "disabled" } }),
      ).rejects.toMatchObject({ status: 503, code: "FEATURE_DISABLED" });
    });
  });
});
