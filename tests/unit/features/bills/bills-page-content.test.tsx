// @vitest-environment jsdom
/*
 * BillsPageContent payment tests:
 * - When the entered payment amount exceeds the remaining bill balance
 *   (e.g. remaining 30, entered 35), the applied amount is capped to the
 *   remaining balance (30) instead of failing with PAYMENT_EXCEEDS_REMAINING.
 * - For CASH payments, the entered excess is forwarded as `tenderedKurus`
 *   when no explicit cash-received value was typed, so change is computed.
 * - For CARD payments, `tenderedKurus` stays omitted.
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

const mockRecordPaymentMutate = vi.fn(async () => ({}));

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
    refetch: vi.fn(),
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
      remainingTotalKurus: 3000,
      changeDueKurus: 0,
      version: 2,
      items: [],
      payments: [],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/features/tables/hooks/use-list-tables", () => ({
  useListTables: () => ({ data: { data: [] } }),
}));

vi.mock("@/features/menu/hooks/use-list-products", () => ({
  useListProducts: () => ({ data: { data: [] } }),
}));

vi.mock("@/features/bills/hooks/use-bill-realtime", () => ({
  useBillRealtime: vi.fn(),
}));

vi.mock("@/features/bills/hooks/use-open-bill", () => ({
  useOpenBill: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/bills/hooks/use-add-bill-item", () => ({
  useAddBillItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/bills/hooks/use-remove-bill-item", () => ({
  useRemoveBillItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/bills/hooks/use-record-bill-payment", () => ({
  useRecordBillPayment: () => ({
    mutateAsync: mockRecordPaymentMutate,
    isPending: false,
  }),
}));
vi.mock("@/features/bills/hooks/use-close-bill", () => ({
  useCloseBill: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/bills/hooks/use-cancel-bill", () => ({
  useCancelBill: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/bills/hooks/use-move-bill", () => ({
  useMoveBill: () => ({ mutateAsync: vi.fn(), isPending: false }),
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
  mockRecordPaymentMutate.mockClear();
});

afterEach(() => {
  cleanup();
});

describe("BillsPageContent overpayment clamping", () => {
  it("caps excess CASH payment to remaining balance and forwards tenderedKurus", async () => {
    renderPage();

    const amountInput = await screen.findByLabelText(
      enMessages.BillsPage.paymentAmount,
    );
    fireEvent.change(amountInput, { target: { value: "35" } });

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.recordPayment }),
    );

    await waitFor(() => {
      expect(mockRecordPaymentMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        method: "CASH",
        amountKurus: 3000,
        tenderedKurus: 3500,
        version: 2,
      });
    });
  });

  it("caps excess CARD payment to remaining balance without tenderedKurus", async () => {
    renderPage();

    const methodSelect = await screen.findByLabelText(
      enMessages.BillsPage.paymentMethod,
    );
    fireEvent.change(methodSelect, { target: { value: "CARD" } });

    const amountInput = screen.getByLabelText(
      enMessages.BillsPage.paymentAmount,
    );
    fireEvent.change(amountInput, { target: { value: "35" } });

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.BillsPage.recordPayment }),
    );

    await waitFor(() => {
      expect(mockRecordPaymentMutate).toHaveBeenCalledWith({
        billId: "bill-1",
        method: "CARD",
        amountKurus: 3000,
        tenderedKurus: undefined,
        version: 2,
      });
    });
  });
});
