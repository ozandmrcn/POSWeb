// @vitest-environment jsdom
/*
 * Settling a bill against an in-memory API (MSW): payment order, versions,
 * replay after a lost answer, receipt failures, and the opener lookup.
 */
import { QueryClientProvider } from "@tanstack/react-query";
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
import { useBillOpener } from "@/features/bills/hooks/use-bill-opener";
import {
  useSettleBill,
  type SettleBillInput,
  type SettleBillResult,
} from "@/features/bills/hooks/use-settle-bill";
import type { DraftPayment } from "@/features/bills/payment-draft";
import { createApiClient } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000/v1";
let bill: { id: string; status: string; version: number; remaining: number };
let calls: string[];
let bodies: Record<string, unknown>[];
let replays: Map<string, { version: string | null; response: object }>;
let loseNext: boolean;
let receiptStatus: number;

const snapshot = () => ({
  id: bill.id,
  tableId: "t1",
  status: bill.status,
  version: bill.version,
  remainingTotalKurus: bill.remaining,
});
const fail = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: code } }, { status });

const handlers = [
  http.post(`${API}/bills/:id/payments`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const key = request.headers.get("idempotency-key")!;
    const version = request.headers.get("if-match");
    calls.push(`pay ${String(body.method)} ${String(body.amountKurus)}`);
    const replay = replays.get(key);
    if (replay)
      return replay.version === version
        ? HttpResponse.json(replay.response)
        : fail(422, "IDEMPOTENCY_KEY_REUSED");
    if (Number(version?.replace(/\D/g, "")) !== bill.version)
      return fail(409, "VERSION_CONFLICT");
    bodies.push(body);
    bill.remaining -= Number(body.amountKurus);
    bill.version += 1;
    replays.set(key, { version, response: snapshot() });
    if (loseNext) {
      loseNext = false;
      return HttpResponse.error();
    }
    return HttpResponse.json(snapshot());
  }),
  http.post(`${API}/bills/:id/close`, () => {
    calls.push("close");
    if (bill.remaining > 0) return fail(409, "BILL_NOT_FULLY_PAID");
    bill.status = "CLOSED";
    bill.version += 1;
    return HttpResponse.json(snapshot());
  }),
  http.post(`${API}/receipts/bills/:id/receipts`, async ({ request }) => {
    const { kind } = (await request.json()) as { kind: string };
    calls.push(`receipt ${kind}`);
    return receiptStatus === 200
      ? HttpResponse.json({ id: "r1", kind })
      : fail(receiptStatus, "INTERNAL_ERROR");
  }),
  http.get(`${API}/bills/:id/logs`, ({ request }) => {
    calls.push(`logs ${new URL(request.url).search}`);
    return HttpResponse.json({
      data: [{ action: "BILL_OPENED", actorUserName: "Ayşe Yılmaz" }],
      meta: { nextCursor: null, hasMore: true },
    });
  }),
];

beforeAll(() => server.listen());
beforeEach(() => {
  bill = { id: "b1", status: "OPEN", version: 4, remaining: 1000 };
  calls = [];
  bodies = [];
  replays = new Map();
  loseNext = false;
  receiptStatus = 200;
  server.use(...handlers);
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function environment() {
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
    options: { businessId: "business-1", client, manager },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  };
}

const part = (
  id: string,
  method: DraftPayment["method"],
  amountKurus: number,
  tenderedKurus: number | null = null,
): DraftPayment => ({ id, method, amountKurus, tenderedKurus, units: {} });

function setup() {
  const { options, wrapper } = environment();
  const { result } = renderHook(() => useSettleBill(options), { wrapper });
  const recorded: string[] = [];
  return {
    recorded,
    async settle(input: Omit<SettleBillInput, "bill">) {
      let settled!: SettleBillResult;
      await act(async () => {
        settled = await result.current.mutateAsync({
          bill: snapshot() as unknown as Bill,
          onRecorded: (id) => recorded.push(id),
          ...input,
        });
      });
      return settled;
    },
  };
}

describe("useSettleBill", () => {
  it("records every part, closes, then prints the payment slip", async () => {
    const { settle, recorded } = setup();
    const settled = await settle({
      payments: [part("a", "CASH", 600, 1000), part("b", "CARD", 400)],
      close: true,
      print: true,
    });
    expect(calls).toEqual([
      "pay CASH 600",
      "pay CARD 400",
      "close",
      "receipt PAYMENT_SLIP",
    ]);
    expect(bodies[0]).toMatchObject({
      tenderedKurus: 1000,
      cashSettlement: "RETURN_CHANGE",
    });
    expect(bodies[1]).not.toHaveProperty("cashSettlement");
    expect(recorded).toEqual(["a", "b"]);
    expect(settled.bill.status).toBe("CLOSED");
  });

  it("keeps the bill open and prints a summary when not closing", async () => {
    const { settle } = setup();
    await settle({
      payments: [part("a", "CARD", 300)],
      close: false,
      print: true,
    });
    expect(calls).toEqual(["pay CARD 300", "receipt BILL_SUMMARY"]);
  });

  it("does not take the money twice after a lost answer", async () => {
    const { settle } = setup();
    const input = {
      payments: [part("a", "CARD", 1000)],
      close: true,
      print: false,
    };
    const before = snapshot() as unknown as Bill;
    loseNext = true;
    await expect(settle(input)).rejects.toThrow();
    // Even the refetched bill, now one version newer, must not break the retry.
    expect(before.version).toBe(4);
    await settle(input);
    expect(bodies).toHaveLength(1);
    expect(bill).toMatchObject({ remaining: 0, status: "CLOSED" });
  });

  it("reports a failed receipt without hiding the payment", async () => {
    receiptStatus = 500;
    const { settle } = setup();
    const settled = await settle({
      payments: [part("a", "CARD", 1000)],
      close: true,
      print: true,
    });
    expect(settled).toMatchObject({ receipt: null, receiptFailed: true });
    expect(settled.bill.status).toBe("CLOSED");
  });
});

describe("useBillOpener", () => {
  const withName = (openedByUserName: string | null) =>
    ({ id: "b1", openedByUserName }) as unknown as Bill;

  it("keeps the name when a refetch answers without it", () => {
    const { options, wrapper } = environment();
    const { result, rerender } = renderHook(
      ({ name }) => useBillOpener(withName(name), options),
      { wrapper, initialProps: { name: "Ada" as string | null } },
    );
    expect(result.current).toBe("Ada");
    rerender({ name: null });
    expect(result.current).toBe("Ada");
    expect(calls).toEqual([]);
  });

  it("reads the name from the first log entry otherwise", async () => {
    const { options, wrapper } = environment();
    const { result } = renderHook(
      () => useBillOpener(withName(null), options),
      {
        wrapper,
      },
    );
    await waitFor(() => expect(result.current).toBe("Ayşe Yılmaz"));
    expect(calls).toEqual(["logs ?limit=1"]);
  });
});
