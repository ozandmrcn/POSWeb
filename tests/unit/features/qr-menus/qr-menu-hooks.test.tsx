// @vitest-environment jsdom
/*
 * QR menu hook tests (Web PLAN 3.1m). Every tenant-scoped hook runs against
 * the MSW mocks at the backend origin through the real fetch path
 * (tests/unit/api/handlers.ts): list, detail, create, update, delete and the
 * QR image endpoint require an Authorization header and answer 401 without
 * it; the public menu endpoint is unauthenticated. On success every
 * mutation invalidates the matching QR menu cache keys. Shapes come from
 * `docs/openapi.json`.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { qrMenuKeys } from "@/features/qr-menus/keys";
import { useCreateQrMenu } from "@/features/qr-menus/hooks/use-create-qr-menu";
import { useDeleteQrMenu } from "@/features/qr-menus/hooks/use-delete-qr-menu";
import { useGetPublicQrMenu } from "@/features/qr-menus/hooks/use-get-public-qr-menu";
import { useGetQrMenu } from "@/features/qr-menus/hooks/use-get-qr-menu";
import { useGetQrMenuQr } from "@/features/qr-menus/hooks/use-get-qr-menu-qr";
import { useListQrMenus } from "@/features/qr-menus/hooks/use-list-qr-menus";
import { useUpdateQrMenu } from "@/features/qr-menus/hooks/use-update-qr-menu";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const QR_MENU_ID = "qr-1";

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

function publicClient(): ApiClient {
  // No token provider: the public menu endpoint is unauthenticated.
  return createApiClient({ baseUrl: API_BASE });
}

describe("qrMenuKeys", () => {
  it("keeps every tenant key under the business slot", () => {
    expect(qrMenuKeys.all(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "qrMenus",
    ]);
    expect(qrMenuKeys.list(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "qrMenus",
      "list",
    ]);
    expect(qrMenuKeys.detail(BUSINESS_ID, QR_MENU_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "qrMenus",
      "detail",
      QR_MENU_ID,
    ]);
    expect(qrMenuKeys.qr(BUSINESS_ID, QR_MENU_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "qrMenus",
      "detail",
      QR_MENU_ID,
      "qr",
    ]);
    expect(qrMenuKeys.create(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "qrMenus",
      "create",
    ]);
    expect(qrMenuKeys.update(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "qrMenus",
      "update",
    ]);
    expect(qrMenuKeys.delete(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "qrMenus",
      "delete",
    ]);
    expect(qrMenuKeys.all(null)).toEqual(["business", null, "qrMenus"]);
  });

  it("keeps public keys tenant-agnostic and distinct from tenant keys", () => {
    expect(qrMenuKeys.public.detail(QR_MENU_ID)).toEqual([
      "qrMenus",
      "public",
      "detail",
      QR_MENU_ID,
    ]);
    expect(qrMenuKeys.public.all()).toEqual(["qrMenus", "public"]);
    expect(qrMenuKeys.public.detail(QR_MENU_ID)).not.toEqual(
      qrMenuKeys.detail(BUSINESS_ID, QR_MENU_ID),
    );
  });
});

describe("useListQrMenus", () => {
  it("returns the business QR menus", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListQrMenus({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      data: [
        { id: "qr-1", name: "Ana Menü", isActive: true },
        { id: "qr-2", name: "Yaz Menüsü", isActive: false },
      ],
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useListQrMenus({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 401 });
  });
});

describe("useGetQrMenu", () => {
  it("returns the QR menu for an existing id", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetQrMenu(QR_MENU_ID, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: QR_MENU_ID,
      name: "Ana Menü",
      menuPath: "/qr-menu/qr-1",
      qrImageDataUrl: expect.stringContaining("data:image/png;base64,"),
    });
  });

  it("returns 404 for an unknown QR menu", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetQrMenu("qr-unknown", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useGetQrMenu(QR_MENU_ID, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 401 });
  });

  it("stays disabled without an id", () => {
    const manager = signedInManager();
    const disabled = renderHook(() => useGetQrMenu(undefined, { manager }), {
      wrapper: makeWrapper(),
    });

    expect(disabled.result.current.fetchStatus).toBe("idle");
    expect(disabled.result.current.data).toBeUndefined();
    expect(disabled.result.current.isSuccess).toBe(false);
  });
});

describe("useCreateQrMenu", () => {
  it("creates a QR menu and returns it", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({ name: "Yeni Menü" });
    });
    expect(data).toMatchObject({
      id: "qr-new",
      name: "Yeni Menü",
      isActive: true,
      menuPath: "/qr-menu/yeni-menü",
    });
  });

  it("rejects with 400 for a missing name", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ name: "" }),
      ).rejects.toMatchObject({ status: 400 });
    });
  });

  it("invalidates the QR menu list on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const listKey = qrMenuKeys.list(BUSINESS_ID);
    queryClient.setQueryData(listKey, {
      data: [{ id: "qr-1", name: "Ana Menü" }],
    });
    const { result } = renderHook(
      () =>
        useCreateQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    await act(async () => {
      await result.current.mutateAsync({ name: "Yeni Menü" });
    });

    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useCreateQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ name: "Yeni Menü" }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });
});

describe("useUpdateQrMenu", () => {
  it("updates a QR menu and returns it", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useUpdateQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        qrMenuId: QR_MENU_ID,
        input: { name: "Güncellenmiş Menü", isActive: false },
      });
    });
    expect(data).toMatchObject({
      id: QR_MENU_ID,
      name: "Güncellenmiş Menü",
      isActive: false,
    });
  });

  it("returns 404 for an unknown QR menu", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useUpdateQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          qrMenuId: "qr-unknown",
          input: { name: "X" },
        }),
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  it("invalidates detail and list on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const detailKey = qrMenuKeys.detail(BUSINESS_ID, QR_MENU_ID);
    const listKey = qrMenuKeys.list(BUSINESS_ID);
    queryClient.setQueryData(detailKey, { id: QR_MENU_ID, name: "Ana Menü" });
    queryClient.setQueryData(listKey, { data: [{ id: QR_MENU_ID }] });
    const { result } = renderHook(
      () =>
        useUpdateQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    await act(async () => {
      await result.current.mutateAsync({
        qrMenuId: QR_MENU_ID,
        input: { name: "Yeni" },
      });
    });

    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });
});

describe("useDeleteQrMenu", () => {
  it("deletes a QR menu with 204", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDeleteQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({ qrMenuId: QR_MENU_ID });
    });
    expect(data).toBeUndefined();
  });

  it("returns 404 for an unknown QR menu", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDeleteQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ qrMenuId: "qr-unknown" }),
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  it("invalidates all QR menu caches on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const allKey = qrMenuKeys.all(BUSINESS_ID);
    const detailKey = qrMenuKeys.detail(BUSINESS_ID, QR_MENU_ID);
    const listKey = qrMenuKeys.list(BUSINESS_ID);
    queryClient.setQueryData(allKey, {});
    queryClient.setQueryData(detailKey, { id: QR_MENU_ID, name: "Ana Menü" });
    queryClient.setQueryData(listKey, { data: [{ id: QR_MENU_ID }] });
    const { result } = renderHook(
      () =>
        useDeleteQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    await act(async () => {
      await result.current.mutateAsync({ qrMenuId: QR_MENU_ID });
    });

    expect(queryClient.getQueryState(allKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useDeleteQrMenu({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ qrMenuId: QR_MENU_ID }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });
});

describe("useGetQrMenuQr", () => {
  it("returns the QR menu for an existing id", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetQrMenuQr(QR_MENU_ID, {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: QR_MENU_ID,
      name: "Ana Menü",
    });
  });

  it("returns 404 for an unknown QR menu", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetQrMenuQr("qr-unknown", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it("stays disabled without an id", () => {
    const manager = signedInManager();
    const disabled = renderHook(() => useGetQrMenuQr(undefined, { manager }), {
      wrapper: makeWrapper(),
    });

    expect(disabled.result.current.fetchStatus).toBe("idle");
    expect(disabled.result.current.data).toBeUndefined();
    expect(disabled.result.current.isSuccess).toBe(false);
  });

  it("sends the x-qr-menu-origin hint set to window.location.origin", async () => {
    const manager = signedInManager();
    let capturedOrigin: string | null = null;
    const client = createApiClient({
      baseUrl: API_BASE,
      getAccessToken: () => manager.getAccessToken(),
      fetchFn: async (input, init) => {
        capturedOrigin =
          new Headers(init?.headers).get("x-qr-menu-origin") ?? null;
        return fetch(input, init);
      },
    });
    const { result } = renderHook(
      () =>
        useGetQrMenuQr(QR_MENU_ID, {
          client,
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(capturedOrigin).toBe(window.location.origin);
  });
});

describe("useGetPublicQrMenu", () => {
  it("returns the public menu without an Authorization header", async () => {
    const { result } = renderHook(
      () => useGetPublicQrMenu(QR_MENU_ID, { client: publicClient() }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: QR_MENU_ID,
      name: "Ana Menü",
      categories: [{ id: "cat-1", name: "Sıcak İçecekler" }],
      items: [{ name: "Latte", unitPriceKurus: 9500, currency: "TRY" }],
    });
  });

  it("returns 404 for an unknown public QR menu", async () => {
    const { result } = renderHook(
      () => useGetPublicQrMenu("qr-unknown", { client: publicClient() }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it("stays disabled without an id", () => {
    const disabled = renderHook(() => useGetPublicQrMenu(undefined), {
      wrapper: makeWrapper(),
    });

    expect(disabled.result.current.fetchStatus).toBe("idle");
    expect(disabled.result.current.data).toBeUndefined();
    expect(disabled.result.current.isSuccess).toBe(false);
  });
});
