// @vitest-environment jsdom
/*
 * Merging and separating tables from the "…" menu (Web PLAN 17.4): the exact
 * requests, the backend preview, refusals and what a waiter may use.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { NextIntlClientProvider } from "next-intl";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { FreeTableMenu } from "@/features/tables/components/free-table-menu";
import { TableBillActionsMenu } from "@/features/tables/components/table-bill-actions-menu";
import type { Bill, Table } from "@/lib/api/types";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";
import { staffMember } from "../permissions/role-permissions";

vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const API = "http://localhost:3000";
const V1 = `${API}/v1`;
vi.stubEnv("NEXT_PUBLIC_API_URL", API);

const table = (id: string, group: Table["group"] = null) =>
  ({
    id,
    name: `Table ${id}`,
    isActive: true,
    seats: 4,
    group,
  }) as unknown as Table;
const bill = (id: string, tableIds: string[], version: number) =>
  ({
    id,
    tableId: tableIds[0],
    tableIds,
    version,
    status: "OPEN",
    currency: "TRY",
    totalKurus: 5000,
    remainingTotalKurus: 5000,
    items: [{ id: "item" }],
  }) as unknown as Bill;

const GROUP = { id: "g1", version: 4, tableIds: ["1", "20"] };
let writes: { path: string; body: unknown; ifMatch: string | null }[];
let done: ReturnType<typeof vi.fn<(open: boolean) => void>>;

const record = async (request: Request) => {
  expect(request.headers.get("idempotency-key")).toBeTruthy();
  writes.push({
    path: new URL(request.url).pathname,
    body: await request.json(),
    ifMatch: request.headers.get("if-match"),
  });
};
const refuse = (status: number, code: string, details?: object) =>
  HttpResponse.json({ error: { code, message: code, details } }, { status });
const preview = (allowed: boolean) =>
  http.get(`${V1}/table-groups/g1/unlink-preview`, ({ request }) => {
    const keepTableId = new URL(request.url).searchParams.get("keepTableId")!;
    const other = keepTableId === "1" ? "20" : "1";
    return HttpResponse.json({
      groupId: "g1",
      groupVersion: 4,
      keepTableId,
      allowed,
      refusedTableIds: allowed ? [] : [other],
      tables: [
        {
          tableId: keepTableId,
          outcome: "KEEPS_BILL",
          totalKurus: 13000,
          paidTotalKurus: 3000,
          remainingTotalKurus: 10000,
        },
        {
          tableId: other,
          outcome: keepTableId === "1" ? "NEW_BILL" : "FREE",
          totalKurus: 5000,
          paidTotalKurus: 0,
          remainingTotalKurus: 5000,
        },
      ],
    });
  });

beforeAll(() => server.listen());
beforeEach(() => {
  writes = [];
  done = vi.fn<(open: boolean) => void>();
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function openMenu({
  role = "CASHIER" as "CASHIER" | "WAITER",
  linked = false,
  locale = "en" as "en" | "tr",
  openBill = undefined as Bill | undefined,
  areaIds = {} as Record<string, string>,
} = {}) {
  const rows = linked
    ? [table("1", GROUP), table("20", GROUP), table("3")]
    : [
        table("1"),
        table("2"),
        table("3"),
        table("8", { id: "g2", version: 1, tableIds: ["8", "9"] }),
        table("9", { id: "g2", version: 1, tableIds: ["8", "9"] }),
      ];
  const tables = rows.map((row) => ({
    ...row,
    areaId: areaIds[row.id] ?? null,
  }));
  const openBills = linked
    ? [bill("b1", ["1", "20"], 6)]
    : [bill("b1", ["1"], 6), bill("b2", ["2"], 7), bill("b8", ["8", "9"], 8)];
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <QueryClientProvider client={createQueryClient()}>
        <TableBillActionsMenu
          bill={openBill ?? openBills[0]!}
          table={tables[0]!}
          tables={tables}
          openBills={openBills}
          me={staffMember(role)}
          businessId="business-1"
          open
          onOpenChange={done}
          showPrint
          onPrint={vi.fn()}
          onPrintFailed={vi.fn()}
          onActionComplete={vi.fn()}
        />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}
const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const tiles = () =>
  [...document.querySelectorAll<HTMLButtonElement>("[data-table-action]")].map(
    (tile) => `${tile.dataset.tableAction}${tile.disabled ? " off" : ""}`,
  );

it("merges with a free table and a group, listing every open bill", async () => {
  server.use(
    http.post(`${V1}/table-groups`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(
        { group: GROUP, bill: bill("b1", ["1", "3", "8", "9"], 9) },
        { status: 201 },
      );
    }),
  );
  openMenu();
  fireEvent.click(button("Merge tables"));
  expect(button("Merge tables").disabled).toBe(true);
  // The group is one choice, and this table is not offered.
  expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  fireEvent.click(screen.getByRole("checkbox", { name: /^Table 3/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /Table 8 \+ Table 9/ }));
  const summary = screen.getByRole("status").textContent;
  expect(summary).toContain("Table 1 + Table 3 + Table 8 + Table 9");
  expect(summary).toMatch(/Table 1 \(.*50\.00\), Table 8 \+ Table 9 \(/);
  fireEvent.click(button("Merge tables"));
  await waitFor(() => expect(done).toHaveBeenCalledWith(false));
  expect(writes).toEqual([
    {
      path: "/v1/table-groups",
      ifMatch: null,
      body: {
        tableId: "1",
        tableIds: ["3", "8", "9"],
        billVersions: [
          { billId: "b1", version: 6 },
          { billId: "b8", version: 8 },
        ],
      },
    },
  ]);
});

it.each([
  [409, "VERSION_CONFLICT", /changed on another device/],
  [403, "FORBIDDEN", /not allowed to merge or separate/],
  [500, "INTERNAL_ERROR", /could not be merged/],
])("explains a merge refused with %i %s", async (status, code, message) => {
  server.use(http.post(`${V1}/table-groups`, () => refuse(status, code)));
  openMenu({ role: "WAITER" });
  fireEvent.click(button("Merge tables"));
  fireEvent.click(screen.getByRole("checkbox", { name: /^Table 2/ }));
  fireEvent.click(button("Merge tables"));
  expect(await screen.findByText(message)).toBeTruthy();
  expect(done).not.toHaveBeenCalled();
});

it("separates with the backend preview of the chosen table", async () => {
  server.use(
    preview(true),
    http.post(`${V1}/table-groups/g1/unlink`, async ({ request }) => {
      await record(request);
      return HttpResponse.json({
        groupId: "g1",
        tableIds: ["1", "20"],
        bills: [bill("b1", ["20"], 7)],
      });
    }),
  );
  openMenu({ linked: true });
  fireEvent.click(button("Separate tables"));
  await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
  const rows = () =>
    screen.getAllByRole("listitem").map((row) => row.textContent);
  expect(rows()[0]).toMatch(/^Table 1Paid .*30\.00 · left .*100\.00.*130\.00$/);
  expect(rows()[1]).toMatch(/^Table 20.*50\.00$/);

  fireEvent.change(screen.getByRole("combobox"), { target: { value: "20" } });
  await waitFor(() => expect(rows()[1]).toBe("Table 1Becomes free"));
  await waitFor(() => expect(button("Separate tables").disabled).toBe(false));
  fireEvent.click(button("Separate tables"));
  await waitFor(() => expect(done).toHaveBeenCalledWith(false));
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({ body: { keepTableId: "20" } });
  expect(writes[0]!.ifMatch).toContain("4");
});

it("blocks a separation the preview refuses", async () => {
  server.use(preview(false));
  openMenu({ linked: true });
  fireEvent.click(button("Separate tables"));
  expect(await screen.findByText(/paid than Table 20 would/)).toBeTruthy();
  expect(button("Separate tables").disabled).toBe(true);
});

it("explains a payment that arrived after the preview", async () => {
  server.use(
    preview(true),
    http.post(`${V1}/table-groups/g1/unlink`, () =>
      refuse(409, "UNLINK_PAYMENT_EXCEEDS_BILL", { tableIds: ["20"] }),
    ),
  );
  openMenu({ linked: true });
  fireEvent.click(button("Separate tables"));
  await waitFor(() => expect(button("Separate tables").disabled).toBe(false));
  fireEvent.click(button("Separate tables"));
  expect(await screen.findByText(/paid than Table 20 would/)).toBeTruthy();
});

it("keeps a shared bill on its tables", () => {
  openMenu({ linked: true, locale: "tr" });
  expect(tiles()).toEqual([
    "pay",
    "quickPay",
    "cancelBill",
    "printReceipt",
    "moveTable off",
    "separateTables",
    "transferBill off",
    "sendToKitchen",
    "eInvoice off",
  ]);
  expect(screen.getAllByText("Önce masaları ayırın")).toHaveLength(2);
  expect(
    screen.getByRole("button", { name: /^E-fatura.*Çok yakında/ }),
  ).toBeTruthy();
});

it("shows a waiter only the actions of that role", () => {
  openMenu({ role: "WAITER" });
  expect(tiles()).toEqual(["mergeTables", "sendToKitchen"]);
});

const serveAreas = () =>
  server.use(
    http.get(`${V1}/table-areas`, () =>
      HttpResponse.json({
        data: [
          { id: "a1", name: "Terrace" },
          { id: "a2", name: "Garden" },
        ],
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
  );

it("names the area wherever another table is chosen", async () => {
  serveAreas();
  openMenu({ areaIds: { "1": "a1", "2": "a2", "3": "a2" } });
  expect(
    await screen.findByRole("heading", { name: "Terrace · Table 1" }),
  ).toBeTruthy();
  const options = () =>
    screen.getAllByRole("option").map((option) => option.textContent);

  fireEvent.click(button("Move table"));
  expect(options()).toContain("Garden · Table 3");
  fireEvent.click(button("Back"));

  fireEvent.click(button("Transfer bill"));
  // Tables 8 and 9 have no area.
  expect(options().join()).toMatch(/Garden · Table 2 · .*,Table 8 \+ Table 9/);
  fireEvent.click(button("Back"));

  fireEvent.click(button("Merge tables"));
  fireEvent.click(screen.getByRole("checkbox", { name: /^Garden · Table 2/ }));
  expect(screen.getByRole("status").textContent).toContain(
    "Terrace · Table 1 + Garden · Table 2",
  );
});

it.each([
  ["a1", "Terrace · Table 1 + Table 20"],
  ["a2", "Terrace · Table 1 + Garden · Table 20"],
])("prints the area on the kitchen ticket (%s)", async (areaId, title) => {
  serveAreas();
  server.use(
    http.post(`${V1}/bills/b1/send`, () =>
      HttpResponse.json({
        bill: bill("b1", ["1", "20"], 7),
        stations: [
          {
            station: "KITCHEN",
            items: [{ id: "i1", quantity: 2, productName: "Tea", note: null }],
          },
        ],
      }),
    ),
  );
  const print = vi.fn();
  vi.stubGlobal("print", print);
  openMenu({ linked: true, areaIds: { "1": "a1", "20": areaId } });
  await screen.findByRole("heading", { name: title });
  fireEvent.click(button("Send to kitchen"));
  fireEvent.click(await screen.findByRole("button", { name: "Print ticket" }));
  await waitFor(() =>
    expect(document.body.textContent).toContain(`${title}\nKitchen\n2 x Tea`),
  );
  vi.unstubAllGlobals();
});

it("offers separating on a linked table without a bill", async () => {
  server.use(preview(true));
  const tables = [table("1", GROUP), table("20", GROUP)];
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={createQueryClient()}>
        <FreeTableMenu
          table={tables[0]!}
          tables={tables}
          openBills={[]}
          me={staffMember("WAITER")}
          businessId="business-1"
          onClose={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  expect(screen.queryByRole("button", { name: "Edit table" })).toBeNull();
  fireEvent.click(button("Separate tables"));
  expect(await screen.findAllByRole("listitem")).toHaveLength(2);
  // Without a bill there are no products to keep anywhere.
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("closes a fully paid table from quick pay without another payment", async () => {
  const paid = {
    ...bill("b1", ["1"], 6),
    paidTotalKurus: 5000,
    remainingTotalKurus: 0,
  };
  server.use(
    http.post(`${V1}/bills/b1/payments`, async ({ request }) => {
      await record(request);
      return refuse(409, "PAYMENT_EXCEEDS_REMAINING");
    }),
    http.post(`${V1}/bills/b1/close`, ({ request }) => {
      writes.push({
        path: new URL(request.url).pathname,
        body: null,
        ifMatch: request.headers.get("if-match"),
      });
      return HttpResponse.json({ ...paid, status: "CLOSED", version: 7 });
    }),
  );
  openMenu({ openBill: paid });
  fireEvent.click(button("Quick pay"));
  expect(screen.getByText(/Nothing is left to pay/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cash" })).toBeNull();
  expect(button("Print & close")).toBeTruthy();
  fireEvent.click(button("Close table"));
  await waitFor(() => expect(done).toHaveBeenCalledWith(false));
  expect(writes.map(({ path }) => path)).toEqual(["/v1/bills/b1/close"]);
  expect(writes[0]!.ifMatch).toContain("6");
});
