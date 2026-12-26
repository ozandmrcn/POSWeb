// @vitest-environment jsdom
/* MSW contract tests of the work counter hooks. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { useEndWork } from "@/features/work/hooks/use-end-work";
import { useStartWork } from "@/features/work/hooks/use-start-work";
import { useWorkLog, useWorkTotals } from "@/features/work/hooks/use-work-log";
import {
  useUpdateWorkSettings,
  useWorkSettings,
} from "@/features/work/hooks/use-work-settings";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import type { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";
const page = { data: [], meta: { nextCursor: null, hasMore: false } };

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const options = {
  businessId: "b1",
  manager: {
    withSessionRetry: <T,>(request: () => Promise<T>) => request(),
  } as unknown as SessionManager,
  client: createApiClient({ baseUrl: API }),
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("work hooks", () => {
  it("sends the intent key when starting and ending", async () => {
    const keys: (string | null)[] = [];
    const answer = ({ request }: { request: Request }) => {
      keys.push(request.headers.get("idempotency-key"));
      return HttpResponse.json({ id: "s1" });
    };
    server.use(
      http.post(`${API}/v1/work-sessions/start`, answer),
      http.post(`${API}/v1/work-sessions/end`, answer),
    );
    const { result } = renderHook(
      () => ({ start: useStartWork(options), end: useEndWork(options) }),
      { wrapper },
    );
    await act(async () => {
      await result.current.start.mutateAsync("key-1");
      await result.current.end.mutateAsync("key-2");
    });
    expect(keys).toEqual(["key-1", "key-2"]);
  });

  it("reads and changes the setting", async () => {
    let sent: unknown;
    server.use(
      http.get(`${API}/v1/work-sessions/settings`, () =>
        HttpResponse.json({ timeTrackingEnabled: false }),
      ),
      http.patch(`${API}/v1/work-sessions/settings`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ timeTrackingEnabled: true });
      }),
    );
    const { result } = renderHook(
      () => ({
        read: useWorkSettings(options),
        write: useUpdateWorkSettings(options),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.read.isSuccess).toBe(true));
    await act(async () => {
      await result.current.write.mutateAsync(true);
    });
    expect(sent).toEqual({ timeTrackingEnabled: true });
  });

  it("asks for everyone's log with the member, one's own without", async () => {
    const urls: string[] = [];
    const answer = ({ request }: { request: Request }) => {
      urls.push(new URL(request.url).pathname + new URL(request.url).search);
      return HttpResponse.json(page);
    };
    server.use(
      http.get(`${API}/v1/work-sessions`, answer),
      http.get(`${API}/v1/work-sessions/me/log`, answer),
      http.get(`${API}/v1/work-sessions/totals`, () =>
        HttpResponse.json({ data: [] }),
      ),
    );
    const { result } = renderHook(
      () => ({
        all: useWorkLog({ ...options, own: false, staffMemberId: "m1" }),
        own: useWorkLog({ ...options, own: true, staffMemberId: "m1" }),
        totals: useWorkTotals({
          ...options,
          from: "2026-12-01",
          to: "2026-12-26",
        }),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.totals.isSuccess).toBe(true));
    await waitFor(() => expect(urls).toHaveLength(2));
    expect(urls).toContain("/v1/work-sessions?staffMemberId=m1&limit=30");
    expect(urls).toContain("/v1/work-sessions/me/log?limit=30");
  });
});
