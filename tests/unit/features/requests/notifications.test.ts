// @vitest-environment jsdom
/* Notification store tests keep the unread badge tenant-free and resettable. */
import { afterEach, describe, expect, it } from "vitest";
import {
  getTableRequestUnreadCount,
  getDashboardNotifications,
  dismissDashboardNotification,
  markTableRequestsRead,
  notifyNewTableRequest,
  pushDemoNotification,
  subscribeTableRequestNotifications,
} from "@/features/requests/notifications";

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

  it("stores a random development notification for the dashboard", () => {
    const before = getDashboardNotifications().length;

    pushDemoNotification();

    expect(getDashboardNotifications()).toHaveLength(before + 1);
    expect(getDashboardNotifications()[0]?.kind).toMatch(/^demo-/);
  });

  it("does not cap the dashboard notification history", () => {
    const before = getDashboardNotifications().length;

    for (let index = 0; index < 8; index += 1) pushDemoNotification();

    expect(getDashboardNotifications()).toHaveLength(before + 8);
  });

  it("dismisses a dashboard notification locally", () => {
    pushDemoNotification();
    const notification = getDashboardNotifications()[0];
    expect(notification).toBeDefined();

    dismissDashboardNotification(notification!.id);

    expect(
      getDashboardNotifications().some((item) => item.id === notification!.id),
    ).toBe(false);
  });
});
