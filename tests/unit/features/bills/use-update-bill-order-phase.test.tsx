// @vitest-environment jsdom
/*
 * useUpdateBillOrderPhase (Web PLAN 22.1): sends the phase with `If-Match` and
 * an `Idempotency-Key`, seeds the bill, and refreshes bills after success and
 * refusal alike so a retry starts from the current version.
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
import { useUpdateBillOrderPhase } from "@/features/bills/hooks/use-update-bill-order-phase";
import { billKeys } from "@/features/bills/keys";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";
const URL = `${API}/v1/bills/bill-1/order-phase`;
const BUSINESS_ID = "business-1";
const bill = { id: "bill-1", orderPhase: "OPEN_ORDER", version: 3 };
const input = {
  billId: "bill-1",
  orderPhase: "PREPARING",
  version: 3,
} as const;
const listKey = billKeys.list(BUSINESS_ID, { status: "OPEN" });

let queryClient: QueryClient;
beforeAll(() => server.listen());
beforeEach(() => {
  queryClient = createQueryClient();
  queryClient.setQueryData(listKey, { data: [bill] });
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
    () => useUpdateBillOrderPhase({ client, manager, businessId: BUSINESS_ID }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  ).result;
}

const stale = () => queryClient.getQueryState(listKey)?.isInvalidated;
const phases = () =>
  queryClient
    .getQueryData<{ data: Array<{ orderPhase: string }> }>(listKey)
    ?.data.map((row) => row.orderPhase);

describe("useUpdateBillOrderPhase", () => {
  it("sends the phase with its headers and seeds the list", async () => {
    let request: Request | undefined;
    server.use(
      http.patch(URL, ({ request: received }) => {
        request = received.clone();
        return HttpResponse.json({
          ...bill,
          orderPhase: "PREPARING",
          version: 4,
        });
      }),
    );

    const result = render();
    await act(async () => {
      await result.current.mutateAsync(input);
    });

    expect(await request!.json()).toEqual({ orderPhase: "PREPARING" });
    expect(request!.headers.get("If-Match")).toContain("3");
    expect(request!.headers.get("Idempotency-Key")).toBeTruthy();
    expect(phases()).toEqual(["PREPARING"]);
    expect(stale()).toBe(true);
  });

  it.each([
    ["VERSION_CONFLICT", 409],
    ["BILL_NOT_OPEN", 409],
    ["FORBIDDEN", 403],
  ])("refreshes bills after %s", async (code, status) => {
    server.use(
      http.patch(URL, () =>
        HttpResponse.json({ error: { code, message: code } }, { status }),
      ),
    );

    const result = render();
    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toMatchObject({
        code,
        status,
      });
    });

    expect(phases()).toEqual(["OPEN_ORDER"]);
    expect(stale()).toBe(true);
  });
});
