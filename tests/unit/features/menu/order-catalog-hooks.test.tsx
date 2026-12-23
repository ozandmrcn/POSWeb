// @vitest-environment jsdom
/* Catalog reads of the order screen: every page, and the barcode lookup. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { useLookupProductByBarcode } from "@/features/menu/hooks/use-get-product-by-barcode";
import { useListAllProducts } from "@/features/menu/hooks/use-list-all-products";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000/v1";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function setup() {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  const client = createApiClient({
    baseUrl: "http://localhost:3000",
    getAccessToken: () => manager.getAccessToken(),
  });
  const queryClient = createQueryClient();
  return {
    options: { client, manager, businessId: "business-1" },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  };
}

it("follows the cursor until the catalog is complete", async () => {
  server.use(
    http.get(`${API}/products`, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get("cursor");
      return HttpResponse.json(
        cursor === "page-2"
          ? { data: [{ id: "b" }], meta: { nextCursor: null, hasMore: false } }
          : {
              data: [{ id: "a" }],
              meta: { nextCursor: "page-2", hasMore: true },
            },
      );
    }),
  );
  const { options, wrapper } = setup();
  const { result } = renderHook(() => useListAllProducts(options), { wrapper });
  await waitFor(() => expect(result.current.data).toHaveLength(2));
  expect(result.current.data?.map((product) => product.id)).toEqual(["a", "b"]);
});

it("reports an unknown barcode after one request", async () => {
  let requests = 0;
  server.use(
    http.get(`${API}/products/by-barcode/:code`, () => {
      requests += 1;
      return HttpResponse.json(
        { error: { code: "NOT_FOUND", message: "Not found." } },
        { status: 404 },
      );
    }),
  );
  const { options, wrapper } = setup();
  const { result } = renderHook(() => useLookupProductByBarcode(options), {
    wrapper,
  });
  await act(async () => {
    await expect(result.current.mutateAsync("123")).rejects.toMatchObject({
      status: 404,
    });
  });
  expect(requests).toBe(1);
});
