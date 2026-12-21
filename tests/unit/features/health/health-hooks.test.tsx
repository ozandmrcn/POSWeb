// @vitest-environment jsdom
/* Health hook tests use the public mock endpoint and never restore a session. */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { useHealthCheck } from "@/features/health/hooks/use-health-check";
import { createQueryClient } from "@/lib/query/create-query-client";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("useHealthCheck", () => {
  it("reads the public backend health response without a session", async () => {
    const { result } = renderHook(
      () => useHealthCheck({ client: createApiClient({ baseUrl: API_BASE }) }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ status: "ok" });
  });

  it("reports an unavailable backend as an error", async () => {
    const { http, HttpResponse } = await import("msw");
    const { server: testServer } = await import("../../api/server");
    testServer.use(
      http.get(`${API_BASE}/v1/health`, () =>
        HttpResponse.json(
          { error: { code: "SERVICE_UNAVAILABLE", message: "Down" } },
          { status: 503 },
        ),
      ),
    );

    const { result } = renderHook(
      () => useHealthCheck({ client: createApiClient({ baseUrl: API_BASE }) }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
