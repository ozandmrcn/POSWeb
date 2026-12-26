/* Unread request notices of the active business, for the dock badge. */
"use client";

import { useMe } from "@/features/auth/hooks/use-me";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import { useSessionState } from "@/lib/session/use-session-state";

export function useTableRequestUnread(): number {
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const notifications = useNotifications({ businessId, enabled: signedIn });
  return (notifications.data?.data ?? []).filter(
    (row) => row.type === "TABLE_REQUEST" && !row.readAt,
  ).length;
}
