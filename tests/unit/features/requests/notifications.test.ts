// @vitest-environment jsdom
/* Notification store tests keep the unread badge tenant-free and resettable. */
import { afterEach, describe, expect, it } from "vitest";
import {
  getTableRequestUnreadCount,
  markTableRequestsRead,
  notifyNewTableRequest,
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
});
