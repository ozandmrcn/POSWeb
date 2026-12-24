// @vitest-environment jsdom
/*
 * Saving an order against an in-memory bill API (MSW). The fake enforces the
 * two backend rules the hook exists for: `If-Match` must be current, and an
 * idempotency key replays only the identical request.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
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
import { http, HttpResponse } from "msw";
import { createApiClient } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import {
  useSaveTableOrder,
  type SaveTableOrderInput,
} from "@/features/tables/hooks/use-save-table-order";
import {
  EMPTY_ORDER_DRAFT,
  addProduct,
  isDraftEmpty,
  type OrderDraft,
} from "@/features/tables/order-draft";
import { server } from "../../api/server";

const API = "http://localhost:3000/v1";
const latte = { id: "latte", name: "Latte", unitPriceKurus: 9500 };
const tea = { id: "tea", name: "Tea", unitPriceKurus: 3000 };

interface Line {
  id: string;
  productId: string;
  productName: string;
  unitPriceKurus: number;
  quantity: number;
  note: string | null;
}
let bill: {
  id: string;
  tableId: string;
  version: number;
  items: Line[];
} | null;
let calls: string[];
let replays: Map<string, { request: string; response: unknown }>;
/** Answers for the next add: applied but the response is lost, or refused. */
let nextAdd: "ok" | "lost" | "inactive";
let ids: number;

const versionOf = (request: Request) =>
  Number((request.headers.get("if-match") ?? "").replace(/\D/g, ""));
const fail = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: code } }, { status });

function addLine(productId: string, quantity: number, note?: string) {
  const product = productId === "tea" ? tea : latte;
  ids += 1;
  bill!.items.push({
    id: `item-${ids}`,
    productId,
    productName: product.name,
    unitPriceKurus: product.unitPriceKurus,
    quantity,
    note: note ?? null,
  });
  bill!.version += 1;
}

let openBody: object | null;

const handlers = [
  http.post(`${API}/bills`, async ({ request }) => {
    const body = (await request.json()) as { tableId: string };
    calls.push("open");
    openBody = body;
    if (bill) return fail(409, "TABLE_OCCUPIED");
    bill = { id: "bill-1", tableId: body.tableId, version: 1, items: [] };
    return HttpResponse.json(structuredClone(bill), { status: 201 });
  }),
  http.post(`${API}/bills/:id/items`, async ({ request }) => {
    const body = (await request.json()) as {
      productId: string;
      quantity: number;
      note?: string;
    };
    const version = versionOf(request);
    calls.push(`add ${body.productId} x${body.quantity}`);
    const key = request.headers.get("idempotency-key")!;
    const identity = JSON.stringify([body, version]);
    const replay = replays.get(key);
    if (replay)
      return replay.request === identity
        ? HttpResponse.json(replay.response as object, { status: 201 })
        : fail(422, "IDEMPOTENCY_KEY_REUSED");
    if (version !== bill!.version) return fail(409, "VERSION_CONFLICT");
    if (nextAdd === "inactive") return fail(409, "PRODUCT_INACTIVE");
    addLine(body.productId, body.quantity, body.note);
    const response = structuredClone(bill);
    replays.set(key, { request: identity, response });
    if (nextAdd === "lost") {
      nextAdd = "ok";
      return HttpResponse.error();
    }
    return HttpResponse.json(response as object, { status: 201 });
  }),
  http.post(`${API}/bills/:id/items/bulk-remove`, async ({ request }) => {
    const body = (await request.json()) as { itemIds: string[] };
    calls.push(`remove ${body.itemIds.join()}`);
    if (versionOf(request) !== bill!.version)
      return fail(409, "VERSION_CONFLICT");
    bill!.items = bill!.items.filter((line) => !body.itemIds.includes(line.id));
    bill!.version += 1;
    return HttpResponse.json(structuredClone(bill) as object);
  }),
];

beforeAll(() => server.listen());
beforeEach(() => {
  openBody = null;
  bill = null;
  calls = [];
  replays = new Map();
  nextAdd = "ok";
  ids = 0;
  server.use(...handlers);
});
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
  const { result } = renderHook(
    () => useSaveTableOrder({ businessId: "business-1", client, manager }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
  let draft: OrderDraft = EMPTY_ORDER_DRAFT;
  return {
    get draft() {
      return draft;
    },
    set draft(next: OrderDraft) {
      draft = next;
    },
    save: (target: Partial<SaveTableOrderInput> = {}) =>
      act(async () => {
        await result.current.mutateAsync({
          tableId: "table-1",
          ...target,
          bill: structuredClone(bill) as unknown as Bill | null,
          draft,
          onProgress: (update) => {
            draft = update(draft);
          },
        });
      }),
  };
}

const quantities = () =>
  bill!.items.map((line) => `${line.productId} x${line.quantity}`);

describe("useSaveTableOrder", () => {
  it("opens the bill only on save and adds each product once", async () => {
    const order = setup();
    order.draft = addProduct(
      addProduct(addProduct(EMPTY_ORDER_DRAFT, latte), latte),
      tea,
    );
    expect(calls).toEqual([]);
    await order.save();
    expect(calls).toEqual(["open", "add latte x2", "add tea x1"]);
    expect(isDraftEmpty(order.draft)).toBe(true);
  });

  it("opens a sale without a table and reports it before adding products", async () => {
    const order = setup();
    order.draft = addProduct(EMPTY_ORDER_DRAFT, tea);
    await order.save({
      tableId: null,
      saleType: "COUNTER",
      onOpened: (opened) => calls.push(`opened ${opened.id}`),
    });
    expect(openBody).toEqual({ billType: "COUNTER" });
    expect(calls).toEqual(["open", "opened bill-1", "add tea x1"]);
  });

  it("splits a saved line and removes it after adding the rest", async () => {
    const order = setup();
    bill = { id: "bill-1", tableId: "table-1", version: 1, items: [] };
    addLine("latte", 3);
    order.draft = { additions: {}, removals: { "latte|9500|": 1 } };
    await order.save();
    expect(calls).toEqual(["add latte x2", "remove item-1"]);
    expect(quantities()).toEqual(["latte x2"]);
    expect(isDraftEmpty(order.draft)).toBe(true);
  });

  it("continues after a refused product without ordering twice", async () => {
    const order = setup();
    order.draft = addProduct(EMPTY_ORDER_DRAFT, latte);
    nextAdd = "inactive";
    await expect(order.save()).rejects.toMatchObject({
      code: "PRODUCT_INACTIVE",
    });
    expect(isDraftEmpty(order.draft)).toBe(false);
    nextAdd = "ok";
    await order.save();
    expect(calls.filter((call) => call === "open")).toHaveLength(1);
    expect(quantities()).toEqual(["latte x1"]);
  });

  it("replays the same request when the response was lost", async () => {
    const order = setup();
    bill = { id: "bill-1", tableId: "table-1", version: 1, items: [] };
    order.draft = addProduct(EMPTY_ORDER_DRAFT, latte);
    nextAdd = "lost";
    await expect(order.save()).rejects.toBeTruthy();
    // The backend did apply it, and the refetched bill has a newer version.
    expect(quantities()).toEqual(["latte x1"]);
    await order.save();
    expect(quantities()).toEqual(["latte x1"]);
    expect(isDraftEmpty(order.draft)).toBe(true);
  });
});
