// @vitest-environment jsdom
/*
 * Tables workspace UI tests (Web PLAN 5.5). The screen gates write actions
 * by role and business status: OWNER/CASHIER on an ACTIVE business can
 * create/edit/delete tables; WAITER only takes orders, and a READ_ONLY status
 * shows the read-only banner. Every table opens its order screen.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import enMessages from "../../../../messages/en.json";
import { TablesPageContent } from "@/features/tables/components/tables-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";
import { staffMember } from "../permissions/role-permissions";

const pushMock = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  usePathname: () => "/tables",
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));

const mockUseSessionState = vi.fn();
const mockUseMe = vi.fn();
const mockUseListTables = vi.fn();
const mockUseListBills = vi.fn();
const mockUseCreateTable = vi.fn();
const mockUseUpdateTable = vi.fn();
const mockUseDeleteTable = vi.fn();

vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => mockUseSessionState(),
}));

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => mockUseMe(),
}));

vi.mock("@/features/tables/hooks/use-list-tables", () => ({
  useListTables: () => mockUseListTables(),
}));

// Areas have their own tests (area-tabs.test.tsx); this cafe has none.
vi.mock("@/features/tables/hooks/use-list-table-areas", () => ({
  useListTableAreas: () => ({
    data: { data: [], meta: { nextCursor: null, hasMore: false } },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/features/bills/hooks/use-list-bills", () => ({
  useListBills: () => mockUseListBills(),
}));

vi.mock("@/features/tables/hooks/use-create-table", () => ({
  useCreateTable: () => mockUseCreateTable(),
}));

vi.mock("@/features/tables/hooks/use-update-table", () => ({
  useUpdateTable: () => mockUseUpdateTable(),
}));

vi.mock("@/features/tables/hooks/use-delete-table", () => ({
  useDeleteTable: () => mockUseDeleteTable(),
}));

const API_BASE = "http://localhost:3000";

vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);

beforeAll(() => server.listen());
beforeEach(() => {
  session.clearSession({ broadcast: false });
  cleanup();
  mockUseSessionState.mockReturnValue({ status: "signed-in" });
  mockUseMe.mockReturnValue({
    data: {
      userRole: "OWNER",
      businessStatus: "ACTIVE",
      businessId: "business-1",
      userName: "Test Owner",
      userEmail: "owner@example.test",
      userId: "user-1",
      activeSessionId: "session-1",
      accessEndsAt: null,
      avatarUrl: null,
      defaultAvatarId: null,
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    dataUpdatedAt: Date.now(),
    refetch: vi.fn(),
  });
  mockUseListTables.mockReturnValue({
    data: {
      data: [
        {
          id: "table-1",
          name: "Table 1",
          seats: 4,
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
        {
          id: "table-2",
          name: "Table 2",
          seats: 2,
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
          updatedAt: "2026-01-01T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    dataUpdatedAt: Date.now(),
    refetch: vi.fn(),
  });
  mockUseListBills.mockReturnValue({
    data: {
      data: [],
      meta: { nextCursor: null, hasMore: false },
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    dataUpdatedAt: Date.now(),
    refetch: vi.fn(),
  });
  mockUseCreateTable.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseUpdateTable.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseDeleteTable.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
});
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function renderPage() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={createQueryClient()}>
        <TablesPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("TablesPageContent read-only and role behavior", () => {
  it("shows write controls for OWNER on an ACTIVE business", async () => {
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });
    expect(screen.queryByRole("button", { name: /Add table/i })).not.toBeNull();
  });

  it("hides write controls for WAITER", async () => {
    mockUseMe.mockReturnValue({
      data: {
        ...staffMember("WAITER"),
        businessStatus: "ACTIVE",
        businessId: "business-1",
        userName: "Test Waiter",
        userEmail: "waiter@example.test",
        userId: "user-2",
        activeSessionId: "session-1",
        accessEndsAt: null,
        avatarUrl: null,
        defaultAvatarId: null,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Add table/i })).toBeNull();
    });
    // A waiter may take orders, so the floor is not announced as read-only.
    expect(screen.queryByText(/Read-only workspace/i)).toBeNull();
    // The "…" menu holds only what a waiter may do.
    fireEvent.click(screen.getByRole("button", { name: "Table 1 options" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: "Merge tables" }),
    ).toBeTruthy();
    expect(
      within(dialog).queryByRole("button", { name: /Edit|Remove/ }),
    ).toBeNull();
  });

  it("shows the read-only banner for a non-ACTIVE business status", async () => {
    mockUseMe.mockReturnValue({
      data: {
        userRole: "OWNER",
        businessStatus: "CANCELLED",
        businessId: "business-1",
        userName: "Test Owner",
        userEmail: "owner@example.test",
        userId: "user-1",
        activeSessionId: "session-1",
        accessEndsAt: null,
        avatarUrl: null,
        defaultAvatarId: null,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });
    await waitFor(() =>
      expect(screen.getByText(/Read-only workspace/i)).not.toBeNull(),
    );
  });
});

describe("TablesPageContent service snapshot", () => {
  const table2 = {
    id: "table-2",
    name: "Table 2",
    seats: 2,
    isActive: true,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
  };

  it("renders server-provided open duration and opener on an occupied table card", async () => {
    mockUseListTables.mockReturnValue({
      data: {
        data: [
          {
            id: "table-1",
            name: "Table 1",
            seats: 4,
            isActive: true,
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T10:00:00.000Z",
            openedAt: "2026-01-01T10:00:00.000Z",
            openDurationSeconds: 1845,
          },
          table2,
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });
    mockUseListBills.mockReturnValue({
      data: {
        data: [
          {
            id: "bill-1",
            tableId: "table-1",
            billType: "DINE_IN",
            status: "OPEN",
            currency: "TRY",
            totalKurus: 3000,
            paidTotalKurus: 0,
            remainingTotalKurus: 3000,
            version: 1,
            items: [],
            payments: [],
            openedAt: "2026-01-01T10:00:00.000Z",
            openDurationSeconds: 1845,
            openedByUserName: "Ada Lovelace",
            closedAt: null,
            closedByUserName: null,
          },
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });

    renderPage();

    expect(await screen.findByText("00:30:45")).toBeTruthy();
    expect(screen.getByText(/30\.00/)).toBeTruthy();
    expect(screen.getByText(/Ada Lovelace/)).toBeTruthy();
  });

  it("renders clean fallbacks for older records without duration or actor", async () => {
    mockUseListTables.mockReturnValue({
      data: {
        data: [
          {
            id: "table-1",
            name: "Table 1",
            seats: 4,
            isActive: true,
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T10:00:00.000Z",
            openedAt: "2026-01-01T10:00:00.000Z",
            openDurationSeconds: null,
          },
          table2,
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });
    mockUseListBills.mockReturnValue({
      data: {
        data: [
          {
            id: "bill-1",
            tableId: "table-1",
            billType: "DINE_IN",
            status: "OPEN",
            currency: "TRY",
            totalKurus: 3000,
            paidTotalKurus: 0,
            remainingTotalKurus: 3000,
            version: 1,
            items: [],
            payments: [],
            openedAt: "2026-01-01T10:00:00.000Z",
            openDurationSeconds: null,
            openedByUserName: null,
            closedAt: null,
            closedByUserName: null,
          },
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });

    renderPage();

    expect(await screen.findByText(/Unknown/)).toBeTruthy();
    expect(screen.queryByText(/Ada Lovelace/)).toBeNull();
  });
});

describe("TablesPageContent table cards", () => {
  const openBill = {
    id: "bill-1",
    tableId: "table-1",
    billType: "DINE_IN",
    status: "OPEN",
    currency: "TRY",
    totalKurus: 3000,
    paidTotalKurus: 0,
    remainingTotalKurus: 3000,
    version: 1,
    items: [],
    payments: [],
    openedAt: "2026-01-01T10:00:00.000Z",
    openDurationSeconds: null,
    openedByUserName: null,
    closedAt: null,
    closedByUserName: null,
  };

  it("navigates to order entry page when clicking an occupied table", async () => {
    mockUseListBills.mockReturnValue({
      data: { data: [openBill], meta: { nextCursor: null, hasMore: false } },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });

    const tableButton = await screen.findByRole("button", {
      name: /^Table 1, Occupied/i,
    });
    fireEvent.click(tableButton);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/tables/table-1/order");
    });
  });

  it("opens the same page for a free table without creating a bill", async () => {
    pushMock.mockClear();
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Table 2, Free" }),
    );
    // The router adds the locale; a prefixed path would become /en/en/... (404).
    expect(pushMock).toHaveBeenCalledWith("/tables/table-2/order");
    expect(screen.queryByText(/ready for service/i)).toBeNull();
  });

  it("opens bill actions from the options button of an occupied table", async () => {
    mockUseListBills.mockReturnValue({
      data: { data: [openBill], meta: { nextCursor: null, hasMore: false } },
      isLoading: false,
      isError: false,
      dataUpdatedAt: Date.now(),
    });
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Table 1 options" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Table 1");
    expect(dialog.textContent).toContain("Move table");
    // Untranslated keys would render as "TablesPage.<key>".
    expect(dialog.textContent).not.toContain("TablesPage.");
  });

  it("transfers a bill after a confirmation with both tables and the amount", async () => {
    const sent: {
      body: unknown;
      ifMatch: string | null;
      key: string | null;
    }[] = [];
    session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    server.use(
      http.post(`${API_BASE}/v1/bills/bill-1/merge`, async ({ request }) => {
        sent.push({
          body: await request.json(),
          ifMatch: request.headers.get("if-match"),
          key: request.headers.get("idempotency-key"),
        });
        return HttpResponse.json({ ...openBill, id: "bill-2" });
      }),
    );
    mockUseListBills.mockReturnValue({
      data: {
        data: [
          openBill,
          { ...openBill, id: "bill-2", tableId: "table-2", version: 7 },
          // A counter sale has no table and is not a transfer target.
          { ...openBill, id: "bill-3", tableId: null, billType: "COUNTER" },
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      dataUpdatedAt: Date.now(),
    });
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Table 1 options" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      [...dialog.querySelectorAll("[data-table-action]")].map((tile) =>
        tile.getAttribute("data-table-action"),
      ),
    ).toEqual([
      "pay",
      "quickPay",
      "cancelBill",
      "printReceipt",
      "moveTable",
      "mergeTables",
      "transferBill",
      "sendToKitchen",
      "eInvoice",
    ]);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Transfer bill" }),
    );
    const target = within(dialog).getByRole("combobox");
    expect(within(target).getAllByRole("option")).toHaveLength(2);
    fireEvent.change(target, { target: { value: "bill-2" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Continue" }));
    expect(dialog.textContent).toMatch(
      /bill of Table 1 \(.*30\.00\) will be added to the bill of Table 2/,
    );
    expect(sent).toEqual([]);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Transfer bill" }),
    );
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      body: { targetBillId: "bill-2", targetVersion: 7 },
    });
    expect(sent[0]!.ifMatch).toContain("1");
    expect(sent[0]!.key).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("shows the seats of a free table only when they are set", async () => {
    mockUseListTables.mockReturnValue({
      data: {
        data: [
          { id: "table-1", name: "Table 1", seats: 4, isActive: true },
          { id: "table-2", name: "Table 2", seats: null, isActive: true },
        ],
      },
    });
    const { container } = renderPage();
    const cards = [...container.querySelectorAll("article")];
    expect(cards.map((card) => card.textContent)).toEqual([
      "Table 1Free4 seats",
      "Table 2Free",
    ]);
    expect(
      cards.map((card) => card.querySelectorAll(".lucide-users").length),
    ).toEqual([1, 0]);
  });

  it.each([
    // paid, remaining, labelled
    [3000, 0, true],
    [1000, 2000, false],
    // Nothing ordered, or everything discounted: no payment was taken.
    [0, 0, false],
  ])(
    "labels a bill with %i paid and %i left: %s",
    async (paid, left, shown) => {
      mockUseListBills.mockReturnValue({
        data: {
          data: [
            { ...openBill, paidTotalKurus: paid, remainingTotalKurus: left },
          ],
        },
        dataUpdatedAt: Date.now(),
      });
      renderPage();
      const card = await screen.findByRole("button", {
        name: /^Table 1, Occupied/,
      });
      expect(screen.queryAllByText("Paid")).toHaveLength(shown ? 1 : 0);
      expect(/Paid$/.test(card.getAttribute("aria-label")!)).toBe(shown);
    },
  );

  it("shows linked tables in their saved place, in one card with one total", async () => {
    const group = { id: "g1", version: 1, tableIds: ["table-1", "table-20"] };
    const row = (id: string, name: string, linked: boolean) => ({
      id,
      name,
      seats: 4,
      isActive: true,
      group: linked ? group : null,
    });
    mockUseListTables.mockReturnValue({
      data: {
        data: [
          row("table-2", "Table 2", false),
          row("table-20", "Table 20", true),
          row("table-1", "Table 1", true),
        ],
      },
    });
    mockUseListBills.mockReturnValue({
      data: { data: [{ ...openBill, tableIds: group.tableIds }] },
      dataUpdatedAt: Date.now(),
    });
    const { container } = renderPage();
    const cards = container.querySelectorAll<HTMLElement>("article");
    expect(cards).toHaveLength(2);
    // Table 2 comes before the group in the API order, so it stays in front.
    expect(cards[0]!.querySelector("h3")!.textContent).toBe("Table 2");
    const card = within(cards[1]!);
    expect(cards[1]!.textContent!.match(/30\.00/g)).toHaveLength(1);
    const names = card.getByRole("button", { name: "Table 1 + Table 20" });
    expect(names.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(names);
    expect(names.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(card.getByRole("button", { name: /^Table 20, Merged/ }));
    expect(pushMock).toHaveBeenCalledWith("/tables/table-20/order");

    fireEvent.click(card.getByRole("button", { name: /options/ }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Table 1 + Table 20" }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("button", { name: "Separate tables" }),
    ).toBeTruthy();
  });

  it("shows sales without a table first, newest in front", async () => {
    const sale = (id: string, billType: string, openedAt: string) => ({
      ...openBill,
      id,
      billType,
      openedAt,
      tableId: null,
      tableIds: [],
    });
    mockUseListBills.mockReturnValue({
      data: {
        data: [
          openBill,
          sale("s1", "COUNTER", "2026-01-01T10:00:00.000Z"),
          sale("s2", "TAKEAWAY", "2026-01-01T11:00:00.000Z"),
        ],
      },
      dataUpdatedAt: Date.now(),
    });
    const { container } = renderPage();
    const names = [...container.querySelectorAll("article h3")].map(
      (heading) => heading.textContent,
    );
    expect(names).toEqual(["Takeaway", "Counter", "Table 1", "Table 2"]);
    fireEvent.click(screen.getByRole("button", { name: /^Counter, Occupied/ }));
    expect(pushMock).toHaveBeenCalledWith("/tables/sale-s1/order");

    // It can move onto a table, but has no table to merge.
    fireEvent.click(screen.getByRole("button", { name: "Takeaway options" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: "Move to a table" }),
    ).toBeTruthy();
    expect(
      within(dialog).queryByRole("button", { name: "Merge tables" }),
    ).toBeNull();
  });

  it("starts a counter or takeaway sale from the header", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Counter sale" }),
    );
    expect(pushMock).toHaveBeenLastCalledWith("/tables/new-counter/order");
    fireEvent.click(screen.getByRole("button", { name: "Takeaway" }));
    expect(pushMock).toHaveBeenLastCalledWith("/tables/new-takeaway/order");
  });

  it("opens edit and remove from the options button of a free table", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Table 2 options" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Edit table" }));
    expect(await screen.findByDisplayValue("Table 2")).toBeTruthy();
  });
});

/* A tile is moved from its handle: by dragging, or with the arrow keys. */
const press = (name: string, key: string) =>
  fireEvent.keyDown(screen.getByRole("button", { name: `Drag ${name}` }), {
    key,
  });

describe("TablesPageContent reorder mode (Web PLAN 21.2)", () => {
  const reorderTable = (
    id: string,
    group?: { id: string; tableIds: string[] },
  ) => ({
    id,
    name:
      id === "table-1" ? "Table 1" : id === "table-2" ? "Table 2" : "Table 3",
    seats: 2,
    isActive: true,
    sortOrder: Number(id.slice(-1)) - 1,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
    ...(group ? { group } : {}),
  });

  it("saves the full ordered list, expanding a linked group", async () => {
    mockUseListTables.mockReturnValue({
      data: {
        data: [
          reorderTable("table-1"),
          reorderTable("table-2", {
            id: "group-1",
            tableIds: ["table-2", "table-3"],
          }),
          // Every member of a linked group carries the group.
          reorderTable("table-3", {
            id: "group-1",
            tableIds: ["table-2", "table-3"],
          }),
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });
    let payload: { tableIds?: string[] } | undefined;
    server.use(
      http.put(`${API_BASE}/v1/tables/order`, async ({ request }) => {
        payload = (await request.json()) as { tableIds?: string[] };
        return HttpResponse.json({
          data: (payload?.tableIds ?? []).map((id, index) => ({
            id,
            name: id,
            seats: 2,
            isActive: true,
            sortOrder: index,
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T10:00:00.000Z",
          })),
        });
      }),
    );

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Edit order" }));
    press("Table 1", "ArrowRight");
    fireEvent.click(screen.getByRole("button", { name: "Save order" }));

    await waitFor(() =>
      expect(payload?.tableIds).toEqual(["table-2", "table-3", "table-1"]),
    );
    expect(screen.queryByRole("button", { name: "Save order" })).toBeNull();
  });

  it("cancels back to the API order and keeps the full list on save", async () => {
    mockUseListTables.mockReturnValue({
      data: {
        data: [
          reorderTable("table-1"),
          reorderTable("table-2"),
          reorderTable("table-3"),
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });
    const payloads: string[][] = [];
    server.use(
      http.put(`${API_BASE}/v1/tables/order`, async ({ request }) => {
        const body = (await request.json()) as { tableIds?: string[] };
        payloads.push(body.tableIds ?? []);
        return HttpResponse.json({
          data: (body.tableIds ?? []).map((id, index) => ({
            id,
            name: id,
            seats: 2,
            isActive: true,
            sortOrder: index,
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T10:00:00.000Z",
          })),
        });
      }),
    );

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Edit order" }));
    press("Table 1", "ArrowRight");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(payloads).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Edit order" }));
    fireEvent.click(screen.getByRole("button", { name: "Save order" }));
    await waitFor(() =>
      expect(payloads).toEqual([["table-1", "table-2", "table-3"]]),
    );
  });

  const threeTables = () =>
    mockUseListTables.mockReturnValue({
      data: {
        data: [
          reorderTable("table-1"),
          reorderTable("table-2"),
          reorderTable("table-3"),
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      refetch: vi.fn(),
    });

  const tileNames = () =>
    [...document.querySelectorAll("[data-tile-name]")].map(
      (node) => node.textContent,
    );

  it("leaves only moving, saving and cancelling in reorder mode", async () => {
    threeTables();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Edit order" }));
    expect(screen.queryByRole("button", { name: "Add table" })).toBeNull();
    expect(screen.queryByRole("button", { name: /options/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Table 1,/ })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(
      "You are in edit mode",
    );
    expect(
      screen
        .getByRole("button", { name: "Drag Table 2" })
        .getAttribute("aria-keyshortcuts"),
    ).toBe("ArrowUp ArrowDown ArrowLeft ArrowRight");
    // The first tile has no place before it.
    press("Table 1", "ArrowLeft");
    expect(tileNames()).toEqual(["Table 1", "Table 2", "Table 3"]);
  });

  it("starts again from the server list after a conflict", async () => {
    threeTables();
    server.use(
      http.put(`${API_BASE}/v1/tables/order`, () =>
        HttpResponse.json(
          { error: { code: "CONFLICT", message: "The table order changed." } },
          { status: 409 },
        ),
      ),
    );
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Edit order" }));
    press("Table 1", "ArrowRight");
    expect(tileNames()).toEqual(["Table 2", "Table 1", "Table 3"]);
    fireEvent.click(screen.getByRole("button", { name: "Save order" }));

    expect(await screen.findByText(/changed on another device/)).toBeTruthy();
    expect(tileNames()).toEqual(["Table 1", "Table 2", "Table 3"]);
  });

  it("offers ordering with TABLES_REORDER alone", async () => {
    threeTables();
    const me = mockUseMe();
    mockUseMe.mockReturnValue({
      ...me,
      data: {
        ...me.data,
        userRole: "CASHIER",
        permissions: ["TABLES_READ", "TABLES_REORDER"],
      },
    });
    renderPage();
    expect(
      await screen.findByRole("button", { name: "Edit order" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add table" })).toBeNull();
  });
});
