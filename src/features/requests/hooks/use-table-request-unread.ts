/* React subscription hook for the browser-local unread request count. */
"use client";

import { useSyncExternalStore } from "react";
import {
  getTableRequestUnreadCount,
  subscribeTableRequestNotifications,
} from "../notifications";

export function useTableRequestUnread(): number {
  return useSyncExternalStore(
    subscribeTableRequestNotifications,
    getTableRequestUnreadCount,
    () => 0,
  );
}
