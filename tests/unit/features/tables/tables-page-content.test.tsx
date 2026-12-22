// @vitest-environment jsdom
/*
 * Tables workspace UI tests (Web PLAN 5.5). The screen gates write actions
 * by role and business status: OWNER/CASHIER on an ACTIVE business can
 * create/edit/delete tables and open bills; WAITER or READ_ONLY status hides
 * writes and shows the read-only banner.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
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
const mockUseOpenBill = vi.fn();

vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => mockUseSessionState(),
}));

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => mockUseMe(),
}));

vi.mock("@/features/tables/hooks/use-list-tables", () => ({
  useListTables: () => mockUseListTables(),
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

vi.mock("@/features/bills/hooks/use-open-bill", () => ({
  useOpenBill: () => mockUseOpenBill(),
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
  mockUseOpenBill.mockReturnValue({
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
        userRole: "WAITER",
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
      refetch: vi.fn(),
    });
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Add table/i })).toBeNull();
    });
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
      refetch: vi.fn(),
    });
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });
    await waitFor(() =>
      expect(screen.getByText(/Read-only workspace/i)).not.toBeNull(),
    );
  });

  it("navigates directly to /bills?billId=... when opening a new bill on a table", async () => {
    pushMock.mockClear();
    mockUseOpenBill.mockReturnValue({
      mutateAsync: vi.fn(async () => ({ id: "bill-new-1" })),
      isPending: false,
    });
    const { fireEvent } = await import("@testing-library/react");
    renderPage();

    const tableButtons = await screen.findAllByRole("button", {
      name: /Table 1/i,
    });
    fireEvent.click(tableButtons[0]!);

    const openBillButton = await screen.findByRole("button", {
      name: /Open new bill/i,
    });
    fireEvent.click(openBillButton);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/bills?billId=bill-new-1");
    });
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
      refetch: vi.fn(),
    });

    renderPage();

    expect(await screen.findByText(/30 min/)).toBeTruthy();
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
      refetch: vi.fn(),
    });

    renderPage();

    expect(await screen.findByText(/Unknown/)).toBeTruthy();
    expect(screen.queryByText(/Ada Lovelace/)).toBeNull();
  });
});

describe("TablesPageContent open-bill workspace (Web PLAN 16.8)", () => {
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
      refetch: vi.fn(),
    });
    const { fireEvent } = await import("@testing-library/react");
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });

    const tableButton = await screen.findByRole("button", {
      name: /^Table 1/i,
    });
    fireEvent.click(tableButton);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/en/tables/table-1/order");
    });
  });

  it("shows detail pane with Open new bill action for a free table", async () => {
    const freeBill = { ...openBill, tableId: "table-99" };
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
          {
            id: "table-3",
            name: "Table 3",
            seats: 4,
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
      refetch: vi.fn(),
    });
    mockUseListBills.mockReturnValue({
      data: { data: [freeBill], meta: { nextCursor: null, hasMore: false } },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    });
    const { fireEvent } = await import("@testing-library/react");
    renderPage();
    await screen.findByRole("heading", { name: /Tables/i });

    const tableButton = await screen.findByRole("button", {
      name: /^Table 3/i,
    });
    fireEvent.click(tableButton);

    const openBillButton = await screen.findByRole("button", {
      name: /Open new bill/i,
    });
    expect(openBillButton).toBeTruthy();
    expect(openBillButton.className).toContain("w-full");
    expect((openBillButton as HTMLButtonElement).disabled).toBe(false);
  });
});
