// @vitest-environment jsdom
/*
 * Table area hooks (Web PLAN 18.2): exact requests, error codes, and which
 * caches an area change refreshes. Shapes come from `docs/openapi.json`.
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
import { useAssignTableArea } from "@/features/tables/hooks/use-assign-table-area";
import { useCreateTableArea } from "@/features/tables/hooks/use-create-table-area";
import { useDeleteTableArea } from "@/features/tables/hooks/use-delete-table-area";
import { useListTableAreas } from "@/features/tables/hooks/use-list-table-areas";
import { useReorderTableAreas } from "@/features/tables/hooks/use-reorder-table-areas";
import { useUpdateTableArea } from "@/features/tables/hooks/use-update-table-area";
import { tableAreaKeys, tableKeys } from "@/features/tables/keys";
import { createApiClient } from "@/lib/api/client";
import type { ListTableAreasResponse } from "@/lib/api/types";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";
const V1 = `${API}/v1`;
const BUSINESS_ID = "business-1";

let queryClient: QueryClient;
beforeAll(() => server.listen());
beforeEach(() => {
  queryClient = createQueryClient();
  queryClient.setQueryData(tableKeys.list(BUSINESS_ID), { data: [] });
  queryClient.setQueryData(tableAreaKeys.list(BUSINESS_ID), { data: [] });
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

const stale = () => ({
  areas: queryClient.getQueryState(tableAreaKeys.list(BUSINESS_ID))
    ?.isInvalidated,
  tables: queryClient.getQueryState(tableKeys.list(BUSINESS_ID))?.isInvalidated,
});

/** Answers one route with an error, whatever its method. */
const refuse = (path: string, status: number, code: string) =>
  server.use(
    http.all(`${V1}${path}`, () =>
      HttpResponse.json({ error: { code, message: code } }, { status }),
    ),
  );

describe("useListTableAreas", () => {
  it("reads every page and keeps the backend order", async () => {
    queryClient.clear();
    server.use(
      http.get(`${V1}/table-areas`, ({ request }) => {
        const second = new URL(request.url).searchParams.get("cursor") === "p2";
        return HttpResponse.json({
          data: [{ id: second ? "a1" : "a2", name: "Terrace" }],
          meta: { nextCursor: second ? null : "p2", hasMore: !second },
        });
      }),
    );
    const result = render(useListTableAreas);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // Two areas may share a name; only the id tells them apart.
    expect(result.current.data?.data.map((area) => area.id)).toEqual([
      "a2",
      "a1",
    ]);
  });
});

describe("area writes", () => {
  it("creates an area and refreshes the areas", async () => {
    const result = render(useCreateTableArea);
    let area: unknown;
    await act(async () => {
      area = await result.current.mutateAsync({ name: "Garden" });
    });
    expect(area).toMatchObject({ id: "area-new", name: "Garden" });
    expect(stale().areas).toBe(true);
  });

  it("renames an area", async () => {
    const result = render(useUpdateTableArea);
    let area: unknown;
    await act(async () => {
      area = await result.current.mutateAsync({
        areaId: "area-1",
        input: { name: "Roof" },
      });
    });
    expect(area).toMatchObject({ id: "area-1", name: "Roof" });
    expect(stale().areas).toBe(true);
  });

  it("deletes an area and refreshes its tables too", async () => {
    const result = render(useDeleteTableArea);
    await act(async () => {
      expect(
        await result.current.mutateAsync({ areaId: "area-1" }),
      ).toBeUndefined();
    });
    expect(stale()).toEqual({ areas: true, tables: true });
  });

  it.each(["area-1", null])("assigns tables to %s", async (areaId) => {
    const result = render(useAssignTableArea);
    let answer: { data: unknown[] } | undefined;
    await act(async () => {
      answer = await result.current.mutateAsync({
        areaId,
        tableIds: ["table-1", "table-2"],
      });
    });
    expect(answer?.data).toEqual([
      expect.objectContaining({ id: "table-1", areaId }),
      expect.objectContaining({ id: "table-2", areaId }),
    ]);
    expect(stale().tables).toBe(true);
  });

  it("shows the saved order at once", async () => {
    const result = render(useReorderTableAreas);
    await act(async () => {
      await result.current.mutateAsync({ areaIds: ["area-2", "area-1"] });
    });
    expect(
      queryClient
        .getQueryData<ListTableAreasResponse>(tableAreaKeys.list(BUSINESS_ID))
        ?.data.map((area) => area.id),
    ).toEqual(["area-2", "area-1"]);
  });
});

describe("refused area writes", () => {
  it("rejects a create without the permission", async () => {
    refuse("/table-areas", 403, "FORBIDDEN");
    const result = render(useCreateTableArea);
    await act(async () => {
      await expect(
        result.current.mutateAsync({ name: "Garden" }),
      ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    });
    expect(stale().areas).toBe(false);
  });

  it("refreshes the areas when one was deleted elsewhere", async () => {
    refuse("/table-areas/gone", 404, "NOT_FOUND");
    const rename = render(useUpdateTableArea);
    const remove = render(useDeleteTableArea);
    await act(async () => {
      await expect(
        rename.current.mutateAsync({ areaId: "gone", input: { name: "X" } }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        remove.current.mutateAsync({ areaId: "gone" }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    expect(stale()).toEqual({ areas: true, tables: true });
  });

  it("refreshes the areas after a stale order", async () => {
    refuse("/table-areas/order", 409, "CONFLICT");
    const result = render(useReorderTableAreas);
    await act(async () => {
      await expect(
        result.current.mutateAsync({ areaIds: ["area-1"] }),
      ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
    });
    expect(stale().areas).toBe(true);
  });

  it("refreshes tables and areas after a refused assignment", async () => {
    refuse("/table-areas/assign", 404, "NOT_FOUND");
    const result = render(useAssignTableArea);
    await act(async () => {
      await expect(
        result.current.mutateAsync({ areaId: "gone", tableIds: ["table-1"] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    expect(stale()).toEqual({ areas: true, tables: true });
  });
});
