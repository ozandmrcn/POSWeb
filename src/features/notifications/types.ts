/*
 * Stored notifications (backend Phase 30). The client writes the text from
 * ids and states; only staff messages carry a title and a body.
 */
import type { WaiterCallReason } from "@/features/requests/types";

export type NotificationType =
  "ORDER_NEW" | "ORDER_PHASE" | "TABLE_REQUEST" | "MESSAGE";

export interface NotificationRecord {
  id: string;
  type: NotificationType;
  billId: string | null;
  tableId: string | null;
  requestId: string | null;
  requestStatus: string | null;
  phase: string | null;
  actorUserId: string | null;
  actorUserName: string | null;
  title: string | null;
  body: string | null;
  callReason?: WaiterCallReason;
  createdAt: string;
}

export interface UserNotification extends NotificationRecord {
  readAt: string | null;
}

export interface NotificationPage {
  data: UserNotification[];
  meta: { nextCursor: string | null; hasMore: boolean };
  unreadCount: number;
}

export interface UnreadCount {
  unreadCount: number;
}
