// @vitest-environment jsdom
/*
 * Stock workspace tests cover the user-facing adjustment flow. The mutation
 * result is deliberately returned by the mock so the test proves the UI uses
 * the server quantity rather than calculating it locally.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { StockPageContent } from "@/features/stock/components/stock-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";

const mutateAsync = vi.fn();
const movementResponse = {
  data: [],
  meta: { hasMore: false, nextCursor: null },
};

vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => ({
    isLoading: false,
    isError: false,
    data: {
      businessId: "biz-1",
      userRole: "OWNER",
      businessStatus: "ACTIVE",
    },
  }),
}));

vi.mock("@/features/menu/hooks/use-list-products", () => ({
  useListProducts: () => ({
    isLoading: false,
    isError: false,
    data: {
      data: [
        {
          id: "prod-1",
          name: "Latte",
          trackStock: true,
          stockQuantity: 4,
          lowStockThreshold: 2,
        },
      ],
    },
  }),
}));

vi.mock("@/features/stock/hooks/use-get-low-stock", () => ({
  useGetLowStock: () => ({
    isLoading: false,
    isError: false,
    data: { data: [] },
  }),
}));

vi.mock("@/features/stock/hooks/use-list-stock-movements", () => ({
  useListStockMovements: () => ({
    isLoading: false,
    isError: false,
    isFetching: false,
    data: movementResponse,
  }),
}));

vi.mock("@/features/stock/hooks/use-adjust-stock", () => ({
  useAdjustStock: () => ({ isPending: false, mutateAsync }),
}));

describe("StockPageContent", () => {
  it("uses the server quantity after a COUNT adjustment", async () => {
    mutateAsync.mockResolvedValueOnce({ stockQuantity: 12 });
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <QueryClientProvider client={createQueryClient()}>
          <StockPageContent />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("4")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Latte/ }));
    fireEvent.change(screen.getByLabelText(enMessages.StockPage.modeLabel), {
      target: { value: "COUNT" },
    });
    fireEvent.change(
      screen.getByLabelText(enMessages.StockPage.countQuantityLabel),
      {
        target: { value: "12" },
      },
    );
    fireEvent.change(screen.getByLabelText(enMessages.StockPage.reasonLabel), {
      target: { value: "Physical count" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enMessages.StockPage.save }),
    );

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({
        productId: "prod-1",
        mode: "COUNT",
        quantity: 12,
        reason: "Physical count",
      });
    });
    expect(screen.getByText("12")).not.toBeNull();
  });
});
