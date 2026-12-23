// @vitest-environment jsdom
/*
 * BillsPageContent payment tests:
 * - For CASH payments, the entered amount is sent directly. The backend caps
 *   the applied amount to the remaining balance and returns the excess as
 *   `changeDueKurus`.
 * - The bill's server-returned `unappliedPaymentKurus` is shown as change due
 *   only while a positive credit remains; it is never used for calculations.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { createQueryClient } from "@/lib/query/create-query-client";
import { BillsPageContent } from "@/features/bills/components/bills-page-content";
import { ApiError } from "@/lib/api/client";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/bills",
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));

const mockSearchParamsGet = vi.fn(() => "bill-1");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/en/bills",
  useSearchParams: () => ({ get: mockSearchParamsGet }),
}));

const mockRecordPaymentMutate = vi.fn(async () => ({
  changeDueKurus: 500,
  unappliedPaymentKurus: 500,
}));
const mockAddItemMutate = vi.fn(async () => ({}));
const mockRemoveItemMutate = vi.fn(async () => ({}));
const mockBulkRemoveItemsMutate = vi.fn(async () => ({}));
const mockBillRefetch = vi.fn();
const mockCloseBillMutate = vi.fn();
const mockOpenBillMutate = vi.fn(async () => ({ id: "bill-2" }));
const mockApplyDiscountMutate = vi.fn(async () => ({}));
const mockCancelBillMutate = vi.fn(async () => ({}));
const mockMoveBillMutate = vi.fn(async () => ({}));
const mockWindowPrint = vi.fn();

vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in", expiresAt: 9999999999 }),
}));

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => ({
    data: {
      userId: "user-1",
      userName: "Owner",
      userEmail: "owner@cafe.test",
      businessId: "biz-1",
      businessName: "Cafe Mavi",
      userRole: "OWNER",
      businessStatus: "ACTIVE",
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: mockBillRefetch,
  }),
}));

vi.mock("@/features/bills/hooks/use-list-bills", () => ({
  useListBills: () => ({
    data: {
      data: [
        {
          id: "bill-1",
          tableId: "table-1",
          status: "OPEN",
          currency: "TRY",
          totalKurus: 3000,
          paidTotalKurus: 0,
          remainingTotalKurus: 3000,
          version: 1,
          items: [],
          payments: [],
        },
      ],
    },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/features/bills/hooks/use-get-bill", () => ({
  useGetBill: () => ({
    data: {
      id: "bill-1",
      tableId: "table-1",
      status: "OPEN",
      currency: "TRY",
      totalKurus: 3000,
      paidTotalKurus: 0,
      remainingTotalKurus: 0,
      changeDueKurus: 500,
      unappliedPaymentKurus: 500,
      version: 2,
      openedAt: "2026-01-01T10:00:00.000Z",
      openDurationSeconds: 1845,
      openedByUserName: "Ada Lovelace",
      closedAt: null,
      closedByUserName: null,
      items: [
        {
          id: "item-tea-1",
          productId: "product-tea",
          productName: "Tea",
          unitPriceKurus: 1500,
          vatRatePercent: 10,
          station: "BAR",
          quantity: 1,
          note: null,
          lineTotalKurus: 1500,
          addedByUserName: "Ada Lovelace",
        },
        {
          id: "item-tea-2",
          productId: "product-tea",
          productName: "Tea",
          unitPriceKurus: 1500,
          vatRatePercent: 10,
          station: "BAR",
          quantity: 1,
          note: null,
          lineTotalKurus: 1500,
          addedByUserName: "Ada Lovelace",
        },
        {
          id: "item-coffee-1",
          productId: "product-coffee",
          productName: "Coffee",
          unitPriceKurus: 1200,
          vatRatePercent: 10,
          station: "BAR",
          quantity: 1,
          note: null,
          lineTotalKurus: 1200,
          addedByUserName: "Bob Smith",
        },
      ],
      payments: [
        {
          id: "payment-cash",
          method: "CASH",
          amountKurus: 1500,
          tenderedKurus: null,
          changeDueKurus: null,
          terminalReference: null,
          createdByUserId: "user-1",
          createdAt: "2026-12-18T10:00:00.000Z",
          occurredAt: null,
          voidedAt: null,
          voidReason: null,
          voidedByUserId: null,
        },
        {
          id: "payment-card",
          method: "CARD",
          amountKurus: 1500,
          tenderedKurus: null,
          changeDueKurus: null,
          terminalReference: "AUTH-1",
          createdByUserId: "user-1",
          createdAt: "2026-12-18T10:01:00.000Z",
          occurredAt: null,
          voidedAt: null,
          voidReason: null,
          voidedByUserId: null,
        },
      ],
    },
    isLoading: false,
    isError: false,
    refetch: mockBillRefetch,
  }),
}));

vi.mock("@/features/tables/hooks/use-list-tables", () => ({
  useListTables: () => ({
    data: {
      data: [{ id: "table-2", name: "Table 2", isActive: true }],
    },
  }),
}));

vi.mock("@/features/receipts/hooks/use-list-receipts-for-bill", () => ({
  useListReceiptsForBill: () => ({
    data: { data: [] },
    isFetching: false,
    refetch: vi.fn(async () => ({ data: { data: [] } })),
  }),
}));
vi.mock("@/features/receipts/hooks/use-create-receipt", () => ({
  useCreateReceipt: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/receipts/hooks/use-reprint-receipt", () => ({
  useReprintReceipt: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/features/menu/hooks/use-list-products", () => ({
  useListProducts: () => ({ data: { data: [] } }),
}));

vi.mock("@/features/bills/hooks/use-bill-realtime", () => ({
  useBillRealtime: vi.fn(),
}));

vi.mock("@/features/bills/hooks/use-open-bill", () => ({
  useOpenBill: () => ({
    mutateAsync: mockOpenBillMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-apply-bill-discount", () => ({
  useApplyBillDiscount: () => ({
    mutateAsync: mockApplyDiscountMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-remove-bill-discount", () => ({
  useRemoveBillDiscount: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/bills/hooks/use-add-bill-item", () => ({
  useAddBillItem: () => ({
    mutateAsync: mockAddItemMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-remove-bill-item", () => ({
  useRemoveBillItem: () => ({
    mutateAsync: mockRemoveItemMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-bulk-remove-bill-items", () => ({
  useBulkRemoveBillItems: () => ({
    mutateAsync: mockBulkRemoveItemsMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-record-bill-payment", () => ({
  useRecordBillPayment: () => ({
    mutateAsync: mockRecordPaymentMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-void-bill-payment", () => ({
  useVoidBillPayment: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-close-bill", () => ({
  useCloseBill: () => ({
    mutateAsync: mockCloseBillMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-cancel-bill", () => ({
  useCancelBill: () => ({
    mutateAsync: mockCancelBillMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-move-bill", () => ({
  useMoveBill: () => ({ mutateAsync: mockMoveBillMutate, isPending: false }),
}));

function renderPage() {
  const client = createQueryClient();
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={client}>
        <BillsPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  Object.defineProperty(window, "print", {
    configurable: true,
    value: mockWindowPrint,
  });
  mockRecordPaymentMutate.mockClear();
  mockAddItemMutate.mockClear();
  mockRemoveItemMutate.mockClear();
  mockBulkRemoveItemsMutate.mockClear();
  mockCloseBillMutate.mockClear();
  mockOpenBillMutate.mockClear();
  mockApplyDiscountMutate.mockClear();
  mockCancelBillMutate.mockClear();
  mockMoveBillMutate.mockClear();
  mockBillRefetch.mockReset();
  mockBillRefetch.mockResolvedValue({ data: undefined });
  mockWindowPrint.mockClear();
});

afterEach(() => {
  cleanup();
  document.cookie = "pos_launcher_apps=; Max-Age=0; Path=/";
});

describe("BillsPageContent payment amount", () => {
  // The payment amount opens in the 0-9 numpad (PLAN 16.10), which has no
  // text input. These tests cover the native keyboard path, so they switch the
  // mode toggle first and then return the labelled input.
  async function enterAmountWithKeyboard() {
    fireEvent.click(
      await screen.findByRole("button", {
        name: enMessages.BillsPage.modeKeyboard,
      }),
    );
    return screen.findByLabelText(enMessages.BillsPage.paymentAmount);
  }

  it("hides the bill summary when receipt actions are disabled locally", async () => {
    document.cookie =
      "pos_launcher_apps=receiptActions=0; Max-Age=3600; Path=/";
    renderPage();

    await waitFor(() => {
      expect(screen.queryByText(enMessages.BillsPage.receiptTitle)).toBeNull();
    });
  });

  it("hides barcode entry when it is disabled locally", async () => {
    document.cookie =
      "pos_launcher_apps=barcodeEnabled=0; Max-Age=3600; Path=/";
    renderPage();

    await waitFor(() => {
      expect(
        screen.queryByLabelText(enMessages.BillsPage.barcodeLabel),
      ).toBeNull();
    });
  });

  it("opens the camera scanner and explains when no camera is available", async () => {
    renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.cameraOpen }),
    );

    expect(
      await screen.findByRole("heading", {
        name: enMessages.BillsPage.cameraTitle,
      }),
    ).toBeTruthy();
    expect(
      await screen.findByText(enMessages.BillsPage.cameraNoCamera),
    ).toBeTruthy();
  });

  it("applies a percentage discount with integer basis points", async () => {
    renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.addDiscount }),
    );
    fireEvent.change(
      screen.getByLabelText(enMessages.BillsPage.discountValue),
      {
        target: { value: "10" },
      },
    );
    fireEvent.change(
      screen.getByLabelText(enMessages.BillsPage.discountReason),
      {
        target: { value: "Loyalty" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.applyDiscount }),
    );

    await waitFor(() => {
      expect(mockApplyDiscountMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        percentBasisPoints: 1000,
        reason: "Loyalty",
        version: 2,
      });
    });
  });

  it("opens a counter bill without a table", async () => {
    renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.newCounterSale }),
    );

    await waitFor(() => {
      expect(mockOpenBillMutate).toHaveBeenCalledWith({ billType: "COUNTER" });
    });
  });

  it("opens a dine-in bill from the open-bills list", async () => {
    renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.newDineInOrder }),
    );
    expect(
      screen.getByRole("dialog", {
        name: enMessages.BillsPage.newDineInOrder,
      }),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText(enMessages.BillsPage.chooseTable), {
      target: { value: "table-2" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.createOrder }),
    );

    await waitFor(() => {
      expect(mockOpenBillMutate).toHaveBeenCalledWith({
        billType: "DINE_IN",
        tableId: "table-2",
      });
    });
  });

  it("shows the pre-close order summary receipt action", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: enMessages.BillsPage.summaryTitle,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: enMessages.BillsPage.printReceipt }),
    ).toBeTruthy();
  });

  it("groups identical bill lines into one compact quantity row", async () => {
    renderPage();

    expect(
      await screen.findByRole("button", {
        name: enMessages.BillsPage.decreaseItem.replace("{name}", "Tea"),
      }),
    ).toBeTruthy();
    expect(screen.getAllByText("Tea").length).toBeGreaterThan(0);
  });

  it("adds and removes one product quantity from the order row", async () => {
    renderPage();

    await screen.findByRole("button", {
      name: enMessages.BillsPage.increaseItem.replace("{name}", "Tea"),
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: enMessages.BillsPage.increaseItem.replace("{name}", "Tea"),
      }),
    );
    await waitFor(() =>
      expect(mockAddItemMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        productId: "product-tea",
        quantity: 1,
        note: undefined,
        version: 2,
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: enMessages.BillsPage.decreaseItem.replace("{name}", "Tea"),
      }),
    );
    await waitFor(() =>
      expect(mockRemoveItemMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        itemId: "item-tea-2",
        version: 2,
      }),
    );
  });

  it("disables decrease at quantity one while keeping remove available", async () => {
    renderPage();

    const decrease = await screen.findByRole("button", {
      name: enMessages.BillsPage.decreaseItem.replace("{name}", "Coffee"),
    });
    expect((decrease as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.getByRole("button", {
        name: enMessages.BillsPage.removeItem.replace("{name}", "Coffee"),
      }),
    ).toBeTruthy();
  });

  it("bulk-removes every line in a grouped product when trash is used", async () => {
    renderPage();

    fireEvent.click(
      screen.getByRole("button", {
        name: enMessages.BillsPage.removeItem.replace("{name}", "Tea"),
      }),
    );

    await waitFor(() =>
      expect(mockBulkRemoveItemsMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        itemIds: ["item-tea-1", "item-tea-2"],
        version: 2,
      }),
    );
  });

  it("locks decrease and trash while increase is pending", async () => {
    let resolveAdd: (value: object) => void = () => undefined;
    mockAddItemMutate.mockImplementation(
      () =>
        new Promise<object>((resolve) => {
          resolveAdd = resolve;
        }),
    );
    renderPage();

    const increase = await screen.findByRole("button", {
      name: enMessages.BillsPage.increaseItem.replace("{name}", "Tea"),
    });
    const decrease = screen.getByRole("button", {
      name: enMessages.BillsPage.decreaseItem.replace("{name}", "Tea"),
    });
    const trash = screen.getByRole("button", {
      name: enMessages.BillsPage.removeItem.replace("{name}", "Tea"),
    });
    fireEvent.click(increase);

    await waitFor(() =>
      expect((increase as HTMLButtonElement).disabled).toBe(true),
    );
    expect((decrease as HTMLButtonElement).disabled).toBe(true);
    expect((trash as HTMLButtonElement).disabled).toBe(true);
    resolveAdd({});
    await waitFor(() =>
      expect((increase as HTMLButtonElement).disabled).toBe(false),
    );
  });

  it("opens compact move and cancel dialogs instead of inline forms", async () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Move bill/i }));
    expect(
      screen.getByRole("dialog", { name: /Move to another table/i }),
    ).toBeTruthy();
    fireEvent.change(
      screen
        .getByRole("dialog", { name: /Move to another table/i })
        .querySelector("select") as HTMLSelectElement,
      {
        target: { value: "table-2" },
      },
    );
    fireEvent.click(
      screen
        .getByRole("dialog", { name: /Move to another table/i })
        .querySelector('button[type="submit"]') as HTMLButtonElement,
    );
    await waitFor(() =>
      expect(mockMoveBillMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        tableId: "table-2",
        version: 2,
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Cancel bill/i }));
    expect(screen.getByRole("dialog", { name: /Cancel bill/i })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(enMessages.BillsPage.cancelReason), {
      target: { value: "Customer request" },
    });
    fireEvent.click(
      screen
        .getByRole("dialog", { name: /Cancel bill/i })
        .querySelector('button[type="submit"]') as HTMLButtonElement,
    );
    await waitFor(() =>
      expect(mockCancelBillMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        reason: "Customer request",
        version: 2,
      }),
    );
  });

  it("does not print when a payment is recorded", async () => {
    renderPage();

    fireEvent.change(await enterAmountWithKeyboard(), {
      target: { value: "10" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.recordPayment }),
    );

    await waitFor(() => expect(mockRecordPaymentMutate).toHaveBeenCalled());
    expect(mockWindowPrint).not.toHaveBeenCalled();
  });

  it("adds a scanned barcode as a bill item", async () => {
    renderPage();

    const barcodeInput = screen.getByLabelText(
      enMessages.BillsPage.barcodeLabel,
    );
    fireEvent.change(barcodeInput, { target: { value: "8690000000012" } });
    fireEvent.submit(barcodeInput.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(mockAddItemMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        barcode: "8690000000012",
        quantity: 1,
        version: 2,
      });
    });
  });

  it("localizes inactive and unknown barcode errors", async () => {
    mockAddItemMutate.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: "PRODUCT_INACTIVE",
        message: "Product is inactive.",
      }),
    );
    renderPage();
    const barcodeInput = screen.getByLabelText(
      enMessages.BillsPage.barcodeLabel,
    );
    fireEvent.change(barcodeInput, { target: { value: "8690000000012" } });
    fireEvent.submit(barcodeInput.closest("form") as HTMLFormElement);
    expect(
      await screen.findByText(enMessages.BillsPage.barcodeInactive),
    ).toBeTruthy();

    cleanup();
    mockAddItemMutate.mockRejectedValueOnce(
      new ApiError({ status: 404, code: "NOT_FOUND", message: "Not found." }),
    );
    renderPage();
    const secondBarcodeInput = screen.getByLabelText(
      enMessages.BillsPage.barcodeLabel,
    );
    fireEvent.change(secondBarcodeInput, {
      target: { value: "8690000000013" },
    });
    fireEvent.submit(secondBarcodeInput.closest("form") as HTMLFormElement);
    expect(
      await screen.findByText(enMessages.BillsPage.barcodeNotFound),
    ).toBeTruthy();
  });

  it("sends an excess CASH amount directly for backend change calculation", async () => {
    renderPage();

    const amountInput = await enterAmountWithKeyboard();
    expect(screen.queryByLabelText("Cash received (for change)")).toBeNull();
    fireEvent.change(amountInput, { target: { value: "35" } });

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.recordPayment }),
    );

    await waitFor(() => {
      expect(mockRecordPaymentMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        method: "CASH",
        amountKurus: 3500,
        cashSettlement: "KEEP_AS_CREDIT",
        version: 2,
      });
    });
    expect(
      await screen.findByText(enMessages.BillsPage.unappliedPayment),
    ).toBeTruthy();
    expect(screen.getAllByText(/5[.,]00/).length).toBeGreaterThan(0);
  });

  it("sends the entered CARD amount without a cash tendered value", async () => {
    renderPage();

    const methodSelect = await screen.findByLabelText(
      enMessages.BillsPage.paymentMethod,
    );
    fireEvent.change(methodSelect, { target: { value: "CARD" } });

    const amountInput = await enterAmountWithKeyboard();
    fireEvent.change(amountInput, { target: { value: "35" } });

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.recordPayment }),
    );

    await waitFor(() => {
      expect(mockRecordPaymentMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        method: "CARD",
        amountKurus: 3500,
        version: 2,
      });
    });
  });

  it("supports meal voucher payments", async () => {
    renderPage();

    fireEvent.change(
      await screen.findByLabelText(enMessages.BillsPage.paymentMethod),
      {
        target: { value: "MEAL_VOUCHER" },
      },
    );
    fireEvent.change(await enterAmountWithKeyboard(), {
      target: {
        value: "35",
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.recordPayment }),
    );

    await waitFor(() => {
      expect(mockRecordPaymentMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        method: "MEAL_VOUCHER",
        amountKurus: 3500,
        version: 2,
      });
    });
  });

  it("allows close when the server says no balance remains", async () => {
    renderPage();

    const closeButton = await screen.findByRole("button", {
      name: enMessages.BillsPage.closeBill,
    });

    expect(closeButton.hasAttribute("disabled")).toBe(false);
    fireEvent.click(closeButton);
    await waitFor(() => expect(mockCloseBillMutate).toHaveBeenCalled());
  });
});

describe("BillsPageContent service snapshot", () => {
  it("renders server-provided open duration, opener and line actors", async () => {
    renderPage();

    expect(await screen.findByText("Opened by")).toBeTruthy();
    expect(screen.getByText(/30 min/)).toBeTruthy();
    expect(screen.getByText(/Added by Ada Lovelace/)).toBeTruthy();
    expect(screen.getByText(/Added by Bob Smith/)).toBeTruthy();
  });
});
