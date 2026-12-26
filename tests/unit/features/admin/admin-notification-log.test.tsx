// @vitest-environment jsdom
/* The admin reads the notification log with its filters, and nothing more. */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { useAdminBusinessNotifications } from "@/features/admin/hooks/use-admin-business-notifications";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import type { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const manager = {
  withSessionRetry: <T,>(request: () => Promise<T>) => request(),
} as unknown as SessionManager;

describe("useAdminBusinessNotifications", () => {
  it("sends only the filters that are set", async () => {
    let query = "";
    server.use(
      http.get(`${API}/v1/admin/businesses/b1/notifications`, ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        });
      }),
    );
    const client = createApiClient({ baseUrl: API });
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () =>
        useAdminBusinessNotifications(
          "b1",
          { from: "2026-12-01", to: "", type: "MESSAGE" },
          { client, manager },
        ),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(query).toBe("?from=2026-12-01&type=MESSAGE&limit=20");
  });
});
