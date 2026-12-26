// @vitest-environment jsdom
/*
 * Payment screen tip entry (Web PLAN 23.2). Renders PaymentWorkspace with the
 * data hooks mocked and asserts the "Add tip" entry point, the keypad view and
 * that adding a tip calls the hook with the bill id and amount.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  cleanup,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { PaymentWorkspace } from "@/features/bills/components/payment-workspace";
import { createQueryClient } from "@/lib/query/create-query-client";

const mockAddTip = { mutateAsync: vi.fn(), isPending: false };
const mockVoidTip = { mutateAsync: vi.fn(), isPending: false };
const mockUseMe = vi.fn();
const mockUseOrderTarget = vi.fn();
const mockSettle = { mutateAsync: vi.fn(), isPending: false, variables: null };
const mockRemoveDiscount = { mutateAsync: vi.fn(), isPending: false };

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => mockUseMe(),
}));
vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));
vi.mock("@/features/tables/hooks/use-floor-area", () => ({
  useFloorArea: () => ({ withArea: (path: string) => path }),
}));
vi.mock("@/features/settings/hooks/use-local-launcher-settings", () => ({
  useLocalLauncherSettings: () => ({
    receiptActions: true,
    discounts: true,
  }),
}));
vi.mock("@/features/tables/hooks/use-order-target", () => ({
  useOrderTarget: () => mockUseOrderTarget(),
}));
vi.mock("@/features/bills/hooks/use-settle-bill", () => ({
  useSettleBill: () => mockSettle,
}));
vi.mock("@/features/bills/hooks/use-remove-bill-discount", () => ({
  useRemoveBillDiscount: () => mockRemoveDiscount,
}));
vi.mock("@/features/bills/hooks/use-add-bill-tip", () => ({
  useAddBillTip: () => mockAddTip,
}));
vi.mock("@/features/bills/hooks/use-void-bill-tip", () => ({
  useVoidBillTip: () => mockVoidTip,
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    back: vi.fn(),
    push: vi.fn(),
  }),
}));

function bill(overrides: Record<string, unknown> = {}) {
  return {
    id: "bill-1",
    tableId: "table-1",
    billType: "DINE_IN",
    status: "OPEN",
    currency: "TRY",
    version: 4,
    items: [
      {
        id: "item-1",
        productId: "p1",
        name: "Tea",
        quantity: 2,
        unitPriceKurus: 5000,
        lineTotalKurus: 10000,
        vatRatePercent: 10,
        station: "BAR",
      },
    ],
    subtotalKurus: 10000,
    totalKurus: 10000,
    remainingTotalKurus: 10000,
    paidTotalKurus: 0,
    discountTotalKurus: 0,
    discounts: [],
    payments: [],
    tips: [],
    tipTotalKurus: 0,
    openDurationSeconds: 60,
    ...overrides,
  } as never;
}

function renderWith(locale: "en" | "tr") {
  const queryClient = createQueryClient();
  const messages = locale === "en" ? enMessages : trMessages;
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale={locale} messages={messages}>
        <PaymentWorkspace tableId="table-1" variant="page" />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe("PaymentWorkspace tips", () => {
  it("opens the tip keypad and adds a tip", async () => {
    mockUseMe.mockReturnValue({
      data: {
        businessId: "biz-1",
        userRole: "CASHIER",
        businessStatus: "ACTIVE",
        permissions: ["BILLS_PAYMENT"],
      },
    });
    mockUseOrderTarget.mockReturnValue({ bill: bill(), isReady: true });

    renderWith("en");
    fireEvent.click(screen.getByRole("button", { name: /Add tip/i }));

    // The keypad view shows the tip amount field and the confirm action.
    expect(screen.getByText(/Tip amount/i)).toBeTruthy();
    const confirm = screen.getByRole("button", { name: /Add tip$/i });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);

    // Type a tip amount then confirm.
    const keypad = within(screen.getByTestId("tip-keypad"));
    fireEvent.click(keypad.getByRole("button", { name: "5" }));
    fireEvent.click(keypad.getByRole("button", { name: "0" }));
    fireEvent.click(keypad.getByRole("button", { name: "0" }));
    expect(
      (screen.getByRole("button", { name: /Add tip$/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /Add tip$/i }));
    await waitFor(() =>
      expect(mockAddTip.mutateAsync).toHaveBeenCalledWith(
        // The keys type lira, like the payment keypad.
        expect.objectContaining({ billId: "bill-1", amountKurus: 50000 }),
      ),
    );
  });

  it("shows recorded tips and their total in the summary", async () => {
    mockUseMe.mockReturnValue({
      data: {
        businessId: "biz-1",
        userRole: "CASHIER",
        businessStatus: "ACTIVE",
        permissions: ["BILLS_PAYMENT"],
      },
    });
    mockUseOrderTarget.mockReturnValue({
      isReady: true,
      bill: bill({
        tipTotalKurus: 500,
        tips: [
          {
            id: "tip-1",
            amountKurus: 500,
            method: "CASH",
            voidedAt: null,
          },
        ],
      }),
    });

    renderWith("tr");
    expect(screen.getByText(/Bahşişler/i)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /bahşişi iptal et/ }),
    ).toBeTruthy();
  });

  it("voids a tip only with a reason", async () => {
    mockUseOrderTarget.mockReturnValue({
      isReady: true,
      bill: bill({
        tipTotalKurus: 500,
        tips: [{ id: "tip-1", amountKurus: 500, voidedAt: null }],
      }),
    });

    renderWith("en");
    fireEvent.click(screen.getByRole("button", { name: /Void the/ }));
    const confirm = screen.getByRole("button", { name: "Void tip" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByRole("textbox", { name: "Reason" }), {
      target: { value: "Wrong amount" },
    });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(mockVoidTip.mutateAsync).toHaveBeenCalledWith({
        billId: "bill-1",
        tipId: "tip-1",
        reason: "Wrong amount",
        version: 4,
      }),
    );
  });
});
