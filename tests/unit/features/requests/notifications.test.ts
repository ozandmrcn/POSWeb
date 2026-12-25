// @vitest-environment jsdom
/* Notification store tests keep the unread badge tenant-free and resettable. */
import { afterEach, describe, expect, it } from "vitest";
import {
  getTableRequestUnreadCount,
  getDashboardNotifications,
  dismissDashboardNotification,
  markTableRequestsRead,
  notifyNewOrder,
  notifyOrderPhase,
  rememberOwnOrderPhase,
  notifyNewTableRequest,
  subscribeTableRequestNotifications,
} from "@/features/requests/notifications";
import type { Bill } from "@/lib/api/types";

afterEach(() => {
  markTableRequestsRead();
});

describe("table request notifications", () => {
  it("increments, publishes and clears the unread count", () => {
    let updates = 0;
    const unsubscribe = subscribeTableRequestNotifications(() => {
      updates += 1;
    });

    notifyNewTableRequest();
    notifyNewTableRequest();
    expect(getTableRequestUnreadCount()).toBe(2);

    markTableRequestsRead();
    expect(getTableRequestUnreadCount()).toBe(0);
    expect(updates).toBe(3);
    unsubscribe();
  });

  it("stores a new request for the dashboard", () => {
    const before = getDashboardNotifications().length;

    notifyNewTableRequest("business-1");

    expect(getDashboardNotifications()).toHaveLength(before + 1);
    expect(getDashboardNotifications()[0]).toMatchObject({
      kind: "table-request",
      businessId: "business-1",
    });
  });

  it("does not cap the dashboard notification history", () => {
    const before = getDashboardNotifications().length;

    for (let index = 0; index < 8; index += 1) notifyNewTableRequest();

    expect(getDashboardNotifications()).toHaveLength(before + 8);
  });

  it("dismisses a dashboard notification locally", () => {
    notifyNewTableRequest();
    const notification = getDashboardNotifications()[0];
    expect(notification).toBeDefined();

    dismissDashboardNotification(notification!.id);

    expect(
      getDashboardNotifications().some((item) => item.id === notification!.id),
    ).toBe(false);
  });
});

describe("order phase notifications", () => {
  const forBill = (billId: string) =>
    getDashboardNotifications().filter((item) => item.order?.billId === billId);

  it("keeps only the latest phase of a bill, with its business", () => {
    const notice = { billId: "bill-a", tableId: "table-1" } as const;
    notifyOrderPhase("business-1", { ...notice, phase: "PREPARING" }, 2);
    notifyOrderPhase("business-1", { ...notice, phase: "READY" }, 3);

    expect(forBill("bill-a")).toHaveLength(1);
    expect(forBill("bill-a")[0]).toMatchObject({
      kind: "order-phase",
      businessId: "business-1",
      order: { phase: "READY" },
    });
  });

  it("stays quiet about a change this device made", () => {
    const notice = { billId: "bill-b", tableId: null } as const;
    notifyOrderPhase("business-1", { ...notice, phase: "PREPARING" }, 2);
    rememberOwnOrderPhase("bill-b", 3);
    notifyOrderPhase("business-1", { ...notice, phase: "READY" }, 3);

    // The outdated notice goes, and no new one is added.
    expect(forBill("bill-b")).toHaveLength(0);
  });
});

describe("new order notifications", () => {
  const now = Date.parse("2026-12-25T12:00:00.000Z");
  // A UUIDv7 starts with its creation time in milliseconds.
  const lineId = (time: number, tail: number) => {
    const hex = time.toString(16).padStart(12, "0");
    return `${hex.slice(0, 8)}-${hex.slice(8)}-7000-8000-00000000000${tail}`;
  };
  const bill = (id: string, ids: string[], updatedAt = now) =>
    ({
      id,
      status: "OPEN",
      tableId: "table-1",
      updatedAt: new Date(updatedAt).toISOString(),
      items: ids.map((itemId) => ({ id: itemId })),
    }) as unknown as Bill;
  const forBill = (billId: string) =>
    getDashboardNotifications().filter((item) => item.order?.billId === billId);

  it("keeps one notice for the lines of one order", () => {
    const first = lineId(now, 1);
    notifyNewOrder("business-1", bill("new-a", [first]));
    notifyNewOrder("business-1", bill("new-a", [first, lineId(now, 2)]));

    expect(forBill("new-a")).toHaveLength(1);
    expect(forBill("new-a")[0]).toMatchObject({
      businessId: "business-1",
      order: { tableId: "table-1", phase: "NEW" },
    });
  });

  it("ignores a later change to the same lines, such as a payment", () => {
    notifyNewOrder("business-1", bill("new-b", [lineId(now - 60_000, 3)], now));

    expect(forBill("new-b")).toHaveLength(0);
  });

  it("does not repeat a dismissed notice for the same line", () => {
    const line = lineId(now, 4);
    notifyNewOrder("business-1", bill("new-c", [line]));
    dismissDashboardNotification(forBill("new-c")[0]!.id);

    notifyNewOrder("business-1", bill("new-c", [line], now + 1_000));

    expect(forBill("new-c")).toHaveLength(0);
  });
});
