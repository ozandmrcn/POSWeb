// @vitest-environment jsdom
/*
 * ServiceSnapshot tests (Web PLAN 16.2). The component renders only
 * server-provided duration/actor values; missing fields produce a neutral
 * fallback, and open vs closed/cancelled bills distinguish the close state.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import enMessages from "../../../messages/en.json";
import trMessages from "../../../messages/tr.json";
import { ServiceSnapshot } from "@/components/service-snapshot";
import type { Bill } from "@/lib/api/types";

const closedBill = {
  id: "bill-1",
  tableId: "table-1",
  status: "CLOSED",
  currency: "TRY",
  totalKurus: 3000,
  paidTotalKurus: 3000,
  remainingTotalKurus: 0,
  version: 2,
  openedAt: "2026-01-01T10:00:00.000Z",
  openDurationSeconds: 5400,
  openedByUserName: "Ada Lovelace",
  closedAt: "2026-01-01T11:30:00.000Z",
  closedByUserName: "Bob Smith",
  items: [],
  payments: [],
} as unknown as Bill;

const oldOpenBill = {
  id: "bill-old",
  tableId: "table-1",
  status: "OPEN",
  currency: "TRY",
  totalKurus: 3000,
  paidTotalKurus: 0,
  remainingTotalKurus: 3000,
  version: 1,
  openedAt: "2026-01-01T10:00:00.000Z",
  openDurationSeconds: null,
  openedByUserName: null,
  closedAt: null,
  closedByUserName: null,
  items: [],
  payments: [],
} as unknown as Bill;

function renderSnapshot(
  bill: Bill,
  locale: "en" | "tr",
  messages: typeof enMessages,
) {
  const ui = (<ServiceSnapshot bill={bill} />) as ReactNode;
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("ServiceSnapshot", () => {
  it("renders a closed bill with server-provided duration and both actors", () => {
    renderSnapshot(closedBill, "en", enMessages);

    expect(screen.getByText("Service snapshot")).toBeTruthy();
    expect(screen.getByText("Opened by")).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("Closed by")).toBeTruthy();
    expect(screen.getByText("Bob Smith")).toBeTruthy();
    expect(screen.getByText("1 h 30 min")).toBeTruthy();
  });

  it("renders clean fallbacks for older open records without snapshots", () => {
    renderSnapshot(oldOpenBill, "en", enMessages);

    expect(screen.getAllByText("Still open").length).toBe(2);
    expect(screen.getAllByText("Unknown").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Ada Lovelace/)).toBeNull();
  });

  it("renders the closed snapshot in Turkish", () => {
    renderSnapshot(closedBill, "tr", trMessages);

    expect(screen.getByText("Hizmet özeti")).toBeTruthy();
    expect(screen.getByText("Açılış yapan")).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("Kapanış yapan")).toBeTruthy();
    expect(screen.getByText("Bob Smith")).toBeTruthy();
    expect(screen.getByText("1 saat 30 dk")).toBeTruthy();
  });

  it("renders clean fallbacks in Turkish for older open records", () => {
    renderSnapshot(oldOpenBill, "tr", trMessages);

    expect(screen.getAllByText("Hâlâ açık").length).toBe(2);
    expect(screen.getAllByText("Bilinmiyor").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Ada Lovelace/)).toBeNull();
  });
});
