// @vitest-environment jsdom
/* The file goes as a form with one key; the export comes back as text. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { useProductFile } from "@/features/menu/hooks/use-product-import";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import type { SessionManager } from "@/lib/session/session";
import { server } from "../api/server";

const API = "http://localhost:3000";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("product file download", () => {
  it("returns the CSV as text", async () => {
    server.use(
      http.get(`${API}/v1/products/export`, () =>
        HttpResponse.text("name,price\nTea,10"),
      ),
    );
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () =>
        useProductFile({
          businessId: "b1",
          manager: {
            withSessionRetry: <T,>(request: () => Promise<T>) => request(),
          } as unknown as SessionManager,
          client: createApiClient({ baseUrl: API }),
        }),
      { wrapper },
    );
    let text = "";
    await act(async () => {
      text = await result.current.mutateAsync("export");
    });
    expect(text).toContain("Tea");
  });
});
