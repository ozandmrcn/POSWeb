// @vitest-environment jsdom
/*
 * useReorderTables (Web PLAN 21.1): sends the full ordered id list, seeds the
 * table list with the returned order, and refreshes the list after a refusal.
 * Shapes come from `docs/openapi.json` (ReorderTablesRequest/ResponseDto).
 */
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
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
import { useReorderTables } from "@/features/tables/hooks/use-reorder-tables";
import { tableKeys } from "@/features/tables/keys";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";
const V1 = `${API}/v1`;
const BUSINESS_ID = "business-1";

const table1 = {
  id: "table-1",
  name: "Table 1",
  seats: 4,
  isActive: true,
  sortOrder: 0,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
};
const table2 = {
  id: "table-2",
  name: "Table 2",
  seats: 2,
  isActive: true,
  sortOrder: 1,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
};
const all = [table1, table2];

let queryClient: QueryClient;
beforeAll(() => server.listen());
beforeEach(() => {
  queryClient = createQueryClient();
  queryClient.setQueryData(tableKeys.list(BUSINESS_ID), {
    data: all,
    meta: { nextCursor: null, hasMore: false },
  });
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function render() {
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
  return renderHook(
    () => useReorderTables({ client, manager, businessId: BUSINESS_ID }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  ).result;
}

const stale = () =>
  queryClient.getQueryState(tableKeys.list(BUSINESS_ID))?.isInvalidated;
const order = () =>
  queryClient
    .getQueryData<{ data: Array<{ id: string }> }>(tableKeys.list(BUSINESS_ID))
    ?.data.map((table) => table.id);

describe("useReorderTables", () => {
  it("sends the full ordered list and seeds the table order", async () => {
    let received: { tableIds?: string[] } | undefined;
    server.use(
      http.put(`${V1}/tables/order`, async ({ request }) => {
        received = (await request.json()) as { tableIds?: string[] };
        const ids = received?.tableIds ?? [];
        return HttpResponse.json({
          data: ids.map((id, index) =>
            id === "table-1"
              ? { ...table1, sortOrder: index }
              : { ...table2, sortOrder: index },
          ),
        });
      }),
    );

    const result = render();
    await act(async () => {
      await result.current.mutateAsync({ tableIds: ["table-2", "table-1"] });
    });

    expect(received?.tableIds).toEqual(["table-2", "table-1"]);
    expect(order()).toEqual(["table-2", "table-1"]);
  });

  it("reorders every cached list, keeping what else a row holds", async () => {
    // The floor reads all pages under its own key.
    const floorKey = tableKeys.list(BUSINESS_ID, { limit: "all" });
    queryClient.setQueryData(floorKey, {
      data: [{ ...table1, openBillId: "bill-1" }, table2],
      meta: { nextCursor: null, hasMore: false },
    });
    server.use(
      http.put(`${V1}/tables/order`, () =>
        HttpResponse.json({
          data: [
            { ...table2, sortOrder: 0 },
            { ...table1, sortOrder: 1 },
          ],
        }),
      ),
    );

    const result = render();
    await act(async () => {
      await result.current.mutateAsync({ tableIds: ["table-2", "table-1"] });
    });

    expect(queryClient.getQueryData(floorKey)).toMatchObject({
      data: [
        { id: "table-2", sortOrder: 0 },
        { id: "table-1", sortOrder: 1, openBillId: "bill-1" },
      ],
    });
  });

  it("refreshes the list after a conflict", async () => {
    server.use(
      http.put(`${V1}/tables/order`, () =>
        HttpResponse.json(
          { error: { code: "CONFLICT", message: "The table order changed." } },
          { status: 409 },
        ),
      ),
    );

    const result = render();
    await act(async () => {
      await expect(
        result.current.mutateAsync({ tableIds: ["table-2", "table-1"] }),
      ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
    });
    expect(stale()).toBe(true);
    expect(order()).toEqual(["table-1", "table-2"]);
  });

  it("refreshes the list when the permission is refused", async () => {
    server.use(
      http.put(`${V1}/tables/order`, () =>
        HttpResponse.json(
          { error: { code: "FORBIDDEN", message: "Forbidden." } },
          { status: 403 },
        ),
      ),
    );

    const result = render();
    await act(async () => {
      await expect(
        result.current.mutateAsync({ tableIds: ["table-2", "table-1"] }),
      ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    });
    expect(stale()).toBe(true);
    expect(order()).toEqual(["table-1", "table-2"]);
  });
});
