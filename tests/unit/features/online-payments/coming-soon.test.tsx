// @vitest-environment jsdom
/* While online payments are closed, no screen offers or reads them. */
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import tr from "../../../../messages/tr.json";
import { OrderPageContent } from "@/features/guest/components/order-page-content";
import { AdminOnlinePayments } from "@/features/online-payments/components/admin-online-payments";
import { BalancesPageContent } from "@/features/online-payments/components/balances-page-content";

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => ({ data: { userRole: "OWNER", businessId: "b1" } }),
}));
vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));
vi.mock("@/components/locale-switcher", () => ({ LocaleSwitcher: () => null }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
vi.mock("@/features/guest/api", () => ({
  useGuestOrder: () => ({
    isPending: false,
    isError: false,
    data: {
      status: "ACCEPTED",
      phase: null,
      orderNumber: 7,
      tableName: null,
      lines: [],
      totalKurus: 1000,
      paidKurus: 0,
      refundedKurus: 0,
      canPayOnline: true,
    },
  }),
  useStartOrderPayment: () => ({ isPending: false }),
}));

afterEach(cleanup);

const show = (node: ReactNode, locale: "en" | "tr" = "en") =>
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : tr}
    >
      {node}
    </NextIntlClientProvider>,
  );

describe("online payments coming soon", () => {
  // No QueryClient is provided: a money read would throw.
  it.each(["en", "tr"] as const)(
    "replaces the money screens (%s)",
    (locale) => {
      const soon = (locale === "en" ? en : tr).Balances.soonTitle;
      show(<BalancesPageContent />, locale);
      expect(screen.getByText(soon)).toBeTruthy();
      cleanup();
      show(<AdminOnlinePayments />, locale);
      expect(screen.getByText(soon)).toBeTruthy();
    },
  );

  it("does not let a guest start a payment", () => {
    show(<OrderPageContent orderCode="abc" />);
    const button = screen.getByRole("button", {
      name: en.Guest.payment.onlineSoon,
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.queryByRole("button", { name: en.Guest.payment.online }),
    ).toBeNull();
  });
});
