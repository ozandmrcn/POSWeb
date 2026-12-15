// @vitest-environment jsdom
/*
 * Table hook tests (Web PLAN 3.1e). Rendered with Testing Library + MSW
 * (tests/unit/api/handlers.ts): every table hook runs against the backend
 * mocks with the session-authenticated client. The delete test pins the
 * OpenAPI 204/no-body contract, and the invalidation test pins that an
 * update marks the tenant's cached table entries stale. Shapes come from
 * `docs/openapi.json`.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import type { UpdateTableRequest } from "@/lib/api/types";
import { tableKeys } from "@/features/tables/keys";
import { useCreateTable } from "@/features/tables/hooks/use-create-table";
import { useDeleteTable } from "@/features/tables/hooks/use-delete-table";
import { useGetTable } from "@/features/tables/hooks/use-get-table";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import { useUpdateTable } from "@/features/tables/hooks/use-update-table";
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

describe("tableKeys", () => {
  it("stays under the tenant prefix with the business slot in every key", () => {
    expect(tableKeys.detail(BUSINESS_ID, "table-1")).toEqual([
      "business",
      BUSINESS_ID,
      "tables",
      "detail",
      "table-1",
    ]);
    expect(tableKeys.list(null)).toEqual([
      "business",
      null,
      "tables",
      "list",
      null,
      null,
      null,
    ]);
    expect(tableKeys.create(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "tables",
      "create",
    ]);
  });

  it("keeps list pages and filters apart in the key", () => {
    expect(tableKeys.list(BUSINESS_ID, { cursor: "page-2" })).not.toEqual(
      tableKeys.list(BUSINESS_ID),
    );
    expect(tableKeys.list(BUSINESS_ID, { isActive: true })).not.toEqual(
      tableKeys.list(BUSINESS_ID, { isActive: false }),
    );
  });
});

describe("table read hooks", () => {
  it("useListTables returns the tables", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListTables({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          isActive: true,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data.map((t) => t.id)).toEqual([
      "table-1",
      "table-2",
    ]);
    expect(result.current.data?.meta.hasMore).toBe(false);
  });

  it("useGetTable returns one table and stays disabled without an id", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetTable("table-1", {
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );
    const disabled = renderHook(() => useGetTable(null, { manager }), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      id: "table-1",
      name: "Table 1",
      isActive: true,
    });
    expect(disabled.result.current.fetchStatus).toBe("idle");
  });
});

describe("table mutation hooks", () => {
  it("useCreateTable posts and returns the new table", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateTable({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        input: { name: "Terrace 1", seats: 6 },
      });
    });
    expect(data).toMatchObject({
      id: "table-new",
      name: "Terrace 1",
      isActive: true,
    });
  });

  it("useCreateTable rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useCreateTable({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ input: { name: "Terrace 1" } }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("useUpdateTable patches name, seats and active flag and invalidates the cache", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const detailKey = tableKeys.detail(BUSINESS_ID, "table-1");
    const listKey = tableKeys.list(BUSINESS_ID, { isActive: true });
    queryClient.setQueryData(detailKey, { id: "table-1", name: "Table 1" });
    queryClient.setQueryData(listKey, {
      data: [{ id: "table-1" }],
      meta: { nextCursor: null, hasMore: false },
    });
    const { result } = renderHook(
      () =>
        useUpdateTable({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper(queryClient) },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        tableId: "table-1",
        input: {
          name: "Table One",
          // The generated seats type is a schema quirk (see the
          // update-table hook note); the wire value is a number.
          seats: 6 as unknown as UpdateTableRequest["seats"],
          isActive: false,
        },
      });
    });

    expect(data).toMatchObject({
      id: "table-1",
      name: "Table One",
      isActive: false,
    });
    expect((data as { seats: unknown }).seats).toBe(6);
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it("useDeleteTable resolves undefined for the 204 response", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useDeleteTable({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown = "unset";
    await act(async () => {
      data = await result.current.mutateAsync({ tableId: "table-1" });
    });
    expect(data).toBeUndefined();
  });
});
