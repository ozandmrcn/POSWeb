// @vitest-environment jsdom
/*
 * Reports history screen UI tests (Web PLAN 16.5). Renders
 * ReportsHistoryPageContent with the data hooks mocked and asserts the
 * chronological list, expandable details, receipt reprint (marked as a copy
 * and triggering the user-triggered print) and both locales, against the
 * backend field shapes. The hooks themselves have their own MSW coverage in
 * bill-hooks / receipt-hooks / bill-audit-log tests.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { ReportsHistoryPageContent } from "@/features/reports/components/reports-history-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";

const mockListBills = vi.fn();
const mockListTables = vi.fn();
const mockListReceiptsForBill = vi.fn();
const mockReprintReceipt = vi.fn();
const mockUseMe = vi.fn();

vi.mock("@/features/staff/hooks/staff-profile-hooks", () => ({
  useListStaffMembers: () => ({
    data: { data: [{ id: "user-2", name: "Ayşe" }] },
  }),
}));

vi.mock("@/features/bills/hooks/use-list-bills", () => ({
  useListBills: (options: unknown) => mockListBills(options),
}));
vi.mock("@/features/tables/hooks/use-list-tables", () => ({
  useListTables: (options: unknown) => mockListTables(options),
}));
vi.mock("@/features/receipts/hooks/use-list-receipts-for-bill", () => ({
  useListReceiptsForBill: (options: unknown) =>
    mockListReceiptsForBill(options),
}));
vi.mock("@/features/receipts/hooks/use-reprint-receipt", () => ({
  useReprintReceipt: (options: unknown) => mockReprintReceipt(options),
}));
vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: (options: unknown) => mockUseMe(options),
}));
vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));
vi.mock("@/features/bills/components/bill-audit-log", () => ({
  BillAuditLog: () => <div data-testid="audit-log" />,
}));

const closedBill1 = {
  id: "bill-closed-1",
  tableId: "table-1",
  billType: "DINE_IN",
  status: "CLOSED",
  paymentMethod: "CASH",
  currency: "TRY",
  version: 2,
  items: [
    {
      id: "item-1",
      productId: "prod-1",
      productName: "Latte",
      unitPriceKurus: 9500,
      vatRatePercent: 10,
      quantity: 2,
      note: null,
      lineTotalKurus: 19000,
    },
  ],
  subtotalKurus: 19000,
  discounts: [
    {
      id: "discount-1",
      billItemId: null,
      kind: "FIXED",
      percentBasisPoints: null,
      fixedAmountKurus: 1000,
      appliedAmountKurus: 1000,
      reason: "Loyalty",
      createdByUserId: "user-1",
      createdAt: "2026-01-01T10:30:00.000Z",
    },
  ],
  discountTotalKurus: 1000,
  payments: [
    {
      id: "payment-1",
      method: "CASH",
      amountKurus: 18000,
      tenderedKurus: 20000,
      changeDueKurus: 2000,
      unappliedPaymentKurus: 0,
      terminalReference: null,
      createdByUserId: "user-1",
      createdAt: "2026-01-01T11:00:00.000Z",
      occurredAt: null,
      voidedAt: null,
      voidReason: null,
      voidedByUserId: null,
    },
  ],
  paidTotalKurus: 18000,
  changeDueKurus: 2000,
  remainingTotalKurus: 0,
  totalKurus: 18000,
  unappliedPaymentKurus: 0,
  vatBreakdown: [
    { vatRatePercent: 10, grossKurus: 18000, vatKurus: 1636, netKurus: 16364 },
  ],
  openedAt: "2026-01-01T10:00:00.000Z",
  closedAt: "2026-01-01T11:05:00.000Z",
  openedOccurredAt: null,
  closedOccurredAt: "2026-01-01T11:05:00.000Z",
  cancellationReason: null,
  cancelledByUserId: null,
  cancelledAt: null,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T11:05:00.000Z",
};

const closedBill2 = {
  ...closedBill1,
  id: "bill-closed-2",
  tableId: "table-2",
  billType: "TAKEAWAY",
  items: [
    {
      id: "item-2",
      productId: "prod-2",
      productName: "Espresso",
      unitPriceKurus: 4000,
      vatRatePercent: 10,
      quantity: 1,
      note: null,
      lineTotalKurus: 4000,
    },
  ],
  subtotalKurus: 4000,
  discountTotalKurus: 0,
  paidTotalKurus: 4000,
  changeDueKurus: 0,
  totalKurus: 4000,
  vatBreakdown: [
    { vatRatePercent: 10, grossKurus: 4000, vatKurus: 364, netKurus: 3636 },
  ],
  closedAt: "2026-01-02T09:05:00.000Z",
  closedOccurredAt: "2026-01-02T09:05:00.000Z",
  updatedAt: "2026-01-02T09:05:00.000Z",
};

const cancelledBill = {
  ...closedBill1,
  id: "bill-cancelled-1",
  tableId: "table-3",
  status: "CANCELLED",
  closedAt: null,
  cancelledAt: "2026-01-03T12:30:00.000Z",
  cancellationReason: "Customer left",
  cancelledByUserId: "user-1",
  paidTotalKurus: 0,
  remainingTotalKurus: 18000,
};

const receipt = {
  id: "receipt-1",
  receiptNo: 7,
  kind: "BILL_SUMMARY",
  snapshot: {
    billId: "bill-closed-1",
    status: "CLOSED",
    billType: "DINE_IN",
    label: null,
    currency: "TRY",
    subtotalKurus: 19000,
    discountTotalKurus: 1000,
    paidTotalKurus: 18000,
    changeDueKurus: 2000,
    totalKurus: 18000,
    lines: [
      {
        productId: "prod-1",
        productName: "Latte",
        unitPriceKurus: 9500,
        vatRatePercent: 10,
        quantity: 2,
        note: null,
        lineTotalKurus: 19000,
      },
    ],
    discounts: [
      {
        id: "discount-1",
        billItemId: null,
        kind: "FIXED",
        percentBasisPoints: null,
        fixedAmountKurus: 1000,
        appliedAmountKurus: 1000,
        reason: "Loyalty",
        createdByUserId: "user-1",
        createdAt: "2026-01-01T10:30:00.000Z",
      },
    ],
    payments: [
      {
        id: "payment-1",
        method: "CASH",
        amountKurus: 18000,
        tenderedKurus: 20000,
        changeDueKurus: 2000,
        terminalReference: null,
        createdByUserId: "user-1",
        createdAt: "2026-01-01T11:00:00.000Z",
        voidedAt: null,
        voidReason: null,
      },
    ],
    legalProfile: null,
    printedAt: "2026-01-01T11:00:00.000Z",
  },
  renderedText: null,
  createdByUserId: "user-1",
  printCount: 1,
  reprintedAt: null,
  reprintedByUserId: null,
  createdAt: "2026-01-01T11:00:00.000Z",
  updatedAt: "2026-01-01T11:00:00.000Z",
};

/*
 * Query results are built once and reused. TanStack Query keeps `data`
 * referentially stable between renders and the screen has an effect keyed on
 * it, so a mock that builds a new object per render would loop forever.
 */
function billsResult(bills: unknown[], nextCursor: string | null = null) {
  return {
    data: { data: bills, meta: { nextCursor, hasMore: nextCursor !== null } },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  };
}

const closedPage = billsResult([closedBill1]);
const closedPageWithMore = billsResult([closedBill1], "page-2");
const closedPageTwo = billsResult([closedBill2]);
const cancelledPage = billsResult([cancelledBill]);

function renderHistory(locale: "en" | "tr", messages: typeof enMessages) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <QueryClientProvider client={createQueryClient()}>
        <ReportsHistoryPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("ReportsHistoryPageContent", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("lists closed bills chronologically and expands details", async () => {
    mockListBills.mockReturnValue(closedPage);
    mockListTables.mockReturnValue({
      data: { data: [{ id: "table-1", name: "Table 1" }] },
    });
    mockListReceiptsForBill.mockReturnValue({
      data: { data: [receipt] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mockReprintReceipt.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);

    expect(
      screen.getByRole("heading", { name: "Reports history" }),
    ).not.toBeNull();
    expect(screen.getByText(/Closed: Jan 1, 2026/)).not.toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: /Closed: Jan 1, 2026/ }),
    );

    expect(
      await screen.findByText(enMessages.ReportsHistoryPage.itemsOrdered),
    ).not.toBeNull();
    // Once in the bill's items and once in the receipt snapshot.
    expect(screen.getAllByText(/2× Latte/)).toHaveLength(2);
    expect(screen.getByTestId("audit-log")).not.toBeNull();
    expect(screen.getByText(/Receipt #7/)).not.toBeNull();
    expect(screen.getByText(/Original/)).not.toBeNull();
  });

  it("marks a reprinted receipt as a copy and triggers the print", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const reprint = vi.fn().mockResolvedValue({
      ...receipt,
      printCount: 2,
      reprintedAt: "2026-01-01T12:00:00.000Z",
    });
    mockListBills.mockReturnValue(closedPage);
    mockListTables.mockReturnValue({ data: { data: [] } });
    // The list already contains a reprint (printCount 2) so the copy badge
    // is asserted directly; the mutation itself is asserted below.
    mockListReceiptsForBill.mockReturnValue({
      data: { data: [{ ...receipt, printCount: 2 }] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mockReprintReceipt.mockReturnValue({
      mutateAsync: reprint,
      isPending: false,
    });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);

    fireEvent.click(
      screen.getByRole("button", { name: /Closed: Jan 1, 2026/ }),
    );
    expect(screen.getByText(/Copy/)).not.toBeNull();
    const reprintButton = await screen.findByRole("button", {
      name: /Reprint/,
    });
    fireEvent.click(reprintButton);

    await waitFor(() =>
      expect(reprint).toHaveBeenCalledWith({ receiptId: "receipt-1" }),
    );
    expect(printSpy).toHaveBeenCalled();
    printSpy.mockRestore();
  });

  it("filters to cancelled bills", async () => {
    // Only the status parameter selects the cancelled page, so the test fails
    // if the filter stops reaching the hook.
    mockListBills.mockImplementation((options: { status: string }) =>
      options.status === "CANCELLED" ? cancelledPage : closedPage,
    );
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockListReceiptsForBill.mockReturnValue({
      data: { data: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mockReprintReceipt.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);

    fireEvent.click(screen.getByRole("button", { name: "Cancelled" }));

    await waitFor(() =>
      expect(screen.getByText(/Cancelled: Jan 3, 2026/)).not.toBeNull(),
    );
    expect(screen.queryByText(/Closed: Jan 1, 2026/)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /Cancelled: Jan 3, 2026/ }),
    );
    expect(screen.getByText(/Customer left/)).not.toBeNull();
  });

  it("appends the next page and shows the newest bill first", async () => {
    mockListBills.mockImplementation((options: { cursor?: string }) =>
      options.cursor === "page-2" ? closedPageTwo : closedPageWithMore,
    );
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);
    fireEvent.click(
      screen.getByRole("button", {
        name: enMessages.ReportsHistoryPage.loadMore,
      }),
    );

    await waitFor(() =>
      expect(
        screen
          .getAllByRole("button", { name: /Closed: / })
          .map((row) => /Jan \d/.exec(row.textContent ?? "")?.[0]),
      ).toEqual(["Jan 2", "Jan 1"]),
    );
  });

  it("renders Turkish labels", async () => {
    mockListBills.mockReturnValue(closedPage);
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockListReceiptsForBill.mockReturnValue({
      data: { data: [receipt] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mockReprintReceipt.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("tr", trMessages);

    expect(
      screen.getByRole("heading", { name: "Rapor geçmişi" }),
    ).not.toBeNull();
    expect(screen.getByText(/Kapalı:/)).not.toBeNull();
  });

  it("sends payment method filter to the bills hook", async () => {
    const captured: unknown[] = [];
    mockListBills.mockImplementation((options: unknown) => {
      captured.push(options);
      return closedPage;
    });
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);

    fireEvent.click(
      screen.getByRole("button", { name: /Closed: Jan 1, 2026/ }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Reprint/ })).not.toBeNull(),
    );
    fireEvent.click(screen.getByRole("combobox", { name: /Payment method/ }));
    fireEvent.click(screen.getByText("Card"));

    await waitFor(() =>
      expect(
        captured.some(
          (o) =>
            o &&
            typeof o === "object" &&
            (o as { paymentMethod?: string }).paymentMethod === "CARD",
        ),
      ).toBe(true),
    );
  });

  it("sends bill type filter to the bills hook", async () => {
    const captured: unknown[] = [];
    mockListBills.mockImplementation((options: unknown) => {
      captured.push(options);
      return closedPage;
    });
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);

    fireEvent.click(screen.getByRole("combobox", { name: /Bill type/ }));
    fireEvent.click(screen.getByText("Takeaway"));

    await waitFor(() =>
      expect(
        captured.some(
          (o) =>
            o &&
            typeof o === "object" &&
            (o as { billType?: string }).billType === "TAKEAWAY",
        ),
      ).toBe(true),
    );
  });

  it("sends table filter to the bills hook", async () => {
    mockListTables.mockReturnValue({
      data: { data: [{ id: "table-1", name: "Table 1" }] },
    });
    const captured: unknown[] = [];
    mockListBills.mockImplementation((options: unknown) => {
      captured.push(options);
      return closedPage;
    });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);

    fireEvent.click(screen.getByRole("combobox", { name: /Table/ }));
    fireEvent.click(screen.getByText("Table 1"));

    await waitFor(() =>
      expect(
        captured.some(
          (o) =>
            o &&
            typeof o === "object" &&
            (o as { tableId?: string }).tableId === "table-1",
        ),
      ).toBe(true),
    );
  });

  it("clears all filters and re-requests the default page", async () => {
    const captured: unknown[] = [];
    mockListBills.mockImplementation((options: unknown) => {
      captured.push(options);
      return closedPage;
    });
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);

    fireEvent.click(screen.getByRole("combobox", { name: /Bill type/ }));
    fireEvent.click(screen.getByText("Takeaway"));

    await waitFor(() =>
      expect(
        captured.some(
          (o) =>
            o &&
            typeof o === "object" &&
            (o as { billType?: string }).billType === "TAKEAWAY",
        ),
      ).toBe(true),
    );

    fireEvent.click(screen.getByRole("button", { name: /Clear filters/ }));

    await waitFor(() =>
      expect(
        captured.some(
          (o) =>
            o &&
            typeof o === "object" &&
            (o as { billType?: string }).billType === undefined,
        ),
      ).toBe(true),
    );
  });

  it("sends a single day as its first and last instant", async () => {
    mockListBills.mockReturnValue(closedPage);
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);
    for (const label of ["From", "To"]) {
      fireEvent.change(screen.getByLabelText(label), {
        target: { value: "2026-06-01" },
      });
    }

    await waitFor(() =>
      expect(mockListBills).toHaveBeenLastCalledWith(
        expect.objectContaining({
          from: "2026-05-31T21:00:00.000Z",
          to: "2026-06-01T20:59:59.999Z",
        }),
      ),
    );
  });

  it("lets the owner pick who handled the bill, by name", async () => {
    mockListBills.mockReturnValue(closedPage);
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockUseMe.mockReturnValue({
      data: { businessId: "biz-1", userId: "user-1", userRole: "OWNER" },
    });

    renderHistory("en", enMessages);
    fireEvent.click(screen.getByRole("combobox", { name: /Handled by/ }));
    fireEvent.click(screen.getByText("Ayşe"));

    await waitFor(() =>
      expect(mockListBills).toHaveBeenLastCalledWith(
        expect.objectContaining({ actorUserId: "user-2" }),
      ),
    );
  });

  it("removes the date filter when the active preset is pressed again", () => {
    mockListBills.mockReturnValue(closedPage);
    mockListTables.mockReturnValue({ data: { data: [] } });
    mockUseMe.mockReturnValue({ data: { businessId: "biz-1" } });

    renderHistory("en", enMessages);
    const today = screen.getByRole("button", { name: "Today" });

    fireEvent.click(today);
    expect(today.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(today);

    expect(today.getAttribute("aria-pressed")).toBe("false");
    expect(mockListBills).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: undefined, to: undefined }),
    );
  });
});
