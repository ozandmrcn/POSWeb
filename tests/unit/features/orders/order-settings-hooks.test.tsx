// @vitest-environment jsdom
/* MSW contract tests for the order approval setting. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { useOrderSettings } from "@/features/orders/hooks/use-order-settings";
import { useUpdateOrderSettings } from "@/features/orders/hooks/use-update-order-settings";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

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

describe("order settings hooks", () => {
  it("reads the setting and saves a change", async () => {
    let sent: unknown;
    server.use(
      http.get(`${API}/v1/order-settings`, () =>
        HttpResponse.json({ autoAcceptOrders: false, updatedAt: null }),
      ),
      http.patch(`${API}/v1/order-settings`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ autoAcceptOrders: true, updatedAt: null });
      }),
    );
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        read: useOrderSettings({ businessId: "b1", manager, client }),
        write: useUpdateOrderSettings({ businessId: "b1", manager, client }),
      }),
      { wrapper },
    );
    await waitFor(() =>
      expect(result.current.read.data?.autoAcceptOrders).toBe(false),
    );
    await act(async () => {
      await result.current.write.mutateAsync(true);
    });
    expect(sent).toEqual({ autoAcceptOrders: true });
    await waitFor(() =>
      expect(result.current.read.data?.autoAcceptOrders).toBe(true),
    );
  });
});
