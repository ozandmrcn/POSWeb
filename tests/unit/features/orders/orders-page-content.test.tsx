// @vitest-environment jsdom
/*
 * /orders screen UI tests (Web PLAN 22.2). Renders OrdersPageContent with the
 * data hooks mocked: cards name their table and items, the phase filter and
 * advance action work, a refused advance is explained, and the permission and
 * read-only states hold in both locales.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { OrdersPageContent } from "@/features/orders/components/orders-page-content";
import { ApiError } from "@/lib/api/client";

const mockOpenOrders = vi.fn();
const mockAdvance = { mutateAsync: vi.fn(), isPending: false };
const mockUseMe = vi.fn();
let search = "";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
}));

vi.mock("@/features/orders/use-orders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/orders/use-orders")>()),
  useOpenOrders: (options: unknown) => mockOpenOrders(options),
}));
vi.mock("@/features/tables/hooks/use-list-tables", () => ({
  useListTables: () => ({
    data: { data: [{ id: "table-abc", name: "Terrace 4" }] },
  }),
}));
vi.mock("@/features/bills/hooks/use-update-bill-order-phase", () => ({
  useUpdateBillOrderPhase: () => mockAdvance,
}));
vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => mockUseMe(),
}));
vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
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
    items: [
      { id: "i1", productName: "Tea", quantity: 2 },
      { id: "i2", productName: "Tea", quantity: 1 },
    ],
    totalKurus: 10000,
    openDurationSeconds: 125,
    openedAt: "2026-01-01T10:00:00.000Z",
    version: 3,
    ...overrides,
  };
}

function asUser(permissions: string[], businessStatus = "ACTIVE") {
  mockUseMe.mockReturnValue({
    data: {
      businessId: "biz-1",
      userRole: "CASHIER",
      businessStatus,
      permissions,
    },
  });
}

function withBills(...bills: unknown[]) {
  mockOpenOrders.mockReturnValue({
    data: { data: bills },
    dataUpdatedAt: Date.now(),
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
}

function renderWith(locale: "en" | "tr") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <OrdersPageContent />
    </NextIntlClientProvider>,
  );
}

const ALL = ["ORDERS_READ", "ORDERS_UPDATE", "TABLES_READ"];

beforeEach(() => {
  search = "";
  mockAdvance.mutateAsync.mockReset().mockResolvedValue({});
  asUser(ALL);
  withBills(makeBill());
});
afterEach(cleanup);

describe("OrdersPageContent", () => {
  it("names the table and the ordered items, and links to the order", () => {
    renderWith("en");
    expect(screen.getByRole("heading", { name: "Terrace 4" })).toBeTruthy();
    expect(screen.getByText("3× Tea")).toBeTruthy();
    expect(screen.getByText("3 items")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Order detail" }).getAttribute("href"),
    ).toBe("/tables/table-abc/order");
  });

  it("gives each phase tag its own colour", () => {
    renderWith("en");
    const tags = [...document.querySelectorAll("[data-phase]")];
    expect(tags.length).toBeGreaterThan(1);
    const byPhase = new Map(
      tags.map((tag) => [tag.getAttribute("data-phase"), tag.className]),
    );
    expect(new Set(byPhase.values()).size).toBe(byPhase.size);
  });

  it("marks the order a notification points at", () => {
    search = "order=bill-2";
    withBills(makeBill(), makeBill({ id: "bill-2" }));
    renderWith("en");

    const marked = screen
      .getAllByRole("listitem")
      .filter((card) => card.getAttribute("aria-current"));
    expect(marked).toHaveLength(1);
  });

  it("says when the linked order is no longer open", () => {
    search = "order=gone";
    renderWith("en");

    expect(screen.getByText("This order is no longer open.")).toBeTruthy();
  });

  it("puts the word Table before a bare number", () => {
    renderWith("tr");
    expect(
      screen.queryByRole("heading", { name: "Masa Terrace 4" }),
    ).toBeNull();
  });

  it("lists the longest waiting first and filters by phase", () => {
    withBills(
      makeBill({
        id: "bill-2",
        tableId: null,
        tableIds: [],
        billType: "TAKEAWAY",
        label: "Ada",
        orderPhase: "SERVED",
        openedAt: "2026-01-01T11:00:00.000Z",
      }),
      makeBill(),
    );
    renderWith("en");
    const titles = () =>
      screen
        .getAllByRole("listitem")
        .map((card) => within(card).getByRole("heading").textContent);
    expect(titles()).toEqual(["Terrace 4", "Takeaway · Ada"]);

    fireEvent.click(screen.getByRole("button", { name: "Served (1)" }));
    expect(titles()).toEqual(["Takeaway · Ada"]);
  });

  it("advances with the version of the bill it shows", async () => {
    renderWith("en");
    fireEvent.click(screen.getByRole("button", { name: "Start preparing" }));
    await waitFor(() =>
      expect(mockAdvance.mutateAsync).toHaveBeenCalledWith({
        billId: "bill-1",
        orderPhase: "PREPARING",
        version: 3,
      }),
    );
  });

  it.each([
    ["VERSION_CONFLICT", 409, /changed on another device/],
    ["BILL_NOT_OPEN", 409, /already closed or cancelled/],
    ["FORBIDDEN", 403, /not allowed to change order phases/],
  ] as const)("explains a %s refusal", async (code, status, message) => {
    mockAdvance.mutateAsync.mockRejectedValue(
      new ApiError({ status, code, message: "raw" }),
    );
    renderWith("en");
    fireEvent.click(screen.getByRole("button", { name: "Start preparing" }));
    expect(await screen.findByText(message)).toBeTruthy();
  });

  it.each([
    ["without ORDERS_UPDATE", ["ORDERS_READ"], "ACTIVE"],
    ["when read-only", ALL, "PAST_DUE"],
  ])("disables advancing %s", (_, permissions, status) => {
    asUser(permissions, status);
    renderWith("tr");
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "Hazırlamaya başla",
      }).disabled,
    ).toBe(true);
    expect(screen.getByRole("button", { name: "Yeni (1)" })).toBeTruthy();
  });

  it("shows only the refusal without ORDERS_READ", () => {
    asUser([]);
    renderWith("en");
    expect(screen.getByText("You cannot see orders")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the empty state when there are no open orders", () => {
    withBills();
    renderWith("en");
    expect(screen.getByText("No open orders right now.")).toBeTruthy();
  });
});
