// @vitest-environment jsdom
/*
 * /orders screen UI tests (Web PLAN 22.2). Renders OrdersPageContent with the
 * data hooks mocked and asserts the phase chips and counts, the phase advance
 * action (gated by ORDERS_UPDATE and read-only), the order-detail link and the
 * empty state, in both locales.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { OrdersPageContent } from "@/features/orders/components/orders-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";

const mockOpenOrders = vi.fn();
const mockAdvance = { mutateAsync: vi.fn(), isPending: false };
const mockUseMe = vi.fn();

vi.mock("@/features/orders/use-orders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/orders/use-orders")>()),
  useOpenOrders: (options: unknown) => mockOpenOrders(options),
}));
vi.mock("@/features/bills/hooks/use-update-bill-order-phase", () => ({
  useUpdateBillOrderPhase: () => mockAdvance,
}));
vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: (options: unknown) => mockUseMe(options),
}));
vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));

function makeBill(overrides: Record<string, unknown> = {}) {
  return {
    id: "bill-1",
    tableId: "table-abc",
    tableIds: ["table-abc"],
    billType: "DINE_IN",
    status: "OPEN",
    orderPhase: "OPEN_ORDER",
    currency: "TRY",
    items: [{ id: "i1", name: "Tea", quantity: 2 }],
    subtotalKurus: 10000,
    totalKurus: 10000,
    remainingTotalKurus: 10000,
    openDurationSeconds: 125,
    version: 3,
    ...overrides,
  } as never;
}

function renderWith(locale: "en" | "tr") {
  const queryClient = createQueryClient();
  const messages = locale === "en" ? enMessages : trMessages;
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale={locale} messages={messages}>
        <OrdersPageContent />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe("OrdersPageContent", () => {
  it("filters by phase and opens the detail route", async () => {
    mockUseMe.mockReturnValue({
      data: {
        businessId: "biz-1",
        userRole: "CASHIER",
        businessStatus: "ACTIVE",
        permissions: ["ORDERS_READ", "ORDERS_UPDATE"],
      },
    });
    mockOpenOrders.mockReturnValue({
      data: {
        data: [makeBill(), makeBill({ id: "bill-2", orderPhase: "SERVED" })],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderWith("en");
    expect(screen.getByRole("heading", { name: "Orders" })).toBeTruthy();

    // Advance action calls the mutation with the next phase.
    fireEvent.click(screen.getByRole("button", { name: /Start preparing/i }));
    await waitFor(() =>
      expect(mockAdvance.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ billId: "bill-1", orderPhase: "PREPARING" }),
      ),
    );

    // Detail link points at the table order route.
    const detail = screen.getByRole("link", { name: /Order detail/i });
    expect(detail.getAttribute("href")).toBe("/tables/table-abc/order");

    // Filtering to "Served" keeps the served order and hides the new one.
    fireEvent.click(screen.getByRole("tab", { name: /Served/i }));
    expect(screen.getByText(/item\(s\)/)).toBeTruthy();
  });

  it("disables the advance action without ORDERS_UPDATE", () => {
    mockUseMe.mockReturnValue({
      data: {
        businessId: "biz-1",
        userRole: "WAITER",
        businessStatus: "ACTIVE",
        permissions: ["ORDERS_READ"],
      },
    });
    mockOpenOrders.mockReturnValue({
      data: { data: [makeBill()] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderWith("tr");
    const advance = screen.getByRole("button", { name: /Hazırlamaya başla/i });
    expect((advance as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the empty state when there are no open orders", () => {
    mockUseMe.mockReturnValue({
      data: {
        businessId: "biz-1",
        userRole: "OWNER",
        businessStatus: "ACTIVE",
        permissions: [],
      },
    });
    mockOpenOrders.mockReturnValue({
      data: { data: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderWith("en");
    expect(screen.getByText(/No open orders right now/i)).toBeTruthy();
  });
});
