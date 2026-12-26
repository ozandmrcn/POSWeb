// @vitest-environment jsdom
/* MSW contract tests of the staff phone hooks. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  useOwnPhone,
  useStaffPhones,
  useUpdatePhone,
} from "@/features/staff/hooks/phone-hooks";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import type { SessionManager } from "@/lib/session/session";
import { server } from "../api/server";

const API = "http://localhost:3000";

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

describe("phone hooks", () => {
  it("reads the lists and sends a number only in the body", async () => {
    let body: unknown;
    let url = "";
    server.use(
      http.get(`${API}/v1/staff-phones`, () =>
        HttpResponse.json({ data: [{ id: "m1", phone: null }] }),
      ),
      http.get(`${API}/v1/staff-phones/me`, () =>
        HttpResponse.json({ id: "m2", phone: "+905321234567" }),
      ),
      http.patch(`${API}/v1/staff-phones/m1`, async ({ request }) => {
        url = request.url;
        body = await request.json();
        return HttpResponse.json({ id: "m1" });
      }),
    );
    const { result } = renderHook(
      () => ({
        all: useStaffPhones(options),
        own: useOwnPhone(options),
        update: useUpdatePhone(options),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.own.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.all.isSuccess).toBe(true));
    await act(async () => {
      await result.current.update.mutateAsync({
        memberId: "m1",
        phone: "0532 123 45 67",
      });
    });
    expect(body).toEqual({ phone: "0532 123 45 67" });
    expect(url).not.toContain("0532");
  });
});
