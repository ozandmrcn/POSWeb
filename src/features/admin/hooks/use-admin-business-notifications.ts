/*
 * The notification log of one business, read-only, through the admin session
 * (backend Phase 30). Deleted-by-user records stay here for 90 days.
 */
"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import type {
  NotificationRecord,
  NotificationType,
} from "@/features/notifications/types";
import type { ApiClient } from "@/lib/api/client";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export interface AdminNotification extends NotificationRecord {
  recipientCount: number | null;
  receipts: {
    userId: string;
    userName: string | null;
    readAt: string | null;
    dismissedAt: string | null;
  }[];
}

export interface AdminNotificationFilters {
  from: string;
  to: string;
  type: NotificationType | "";
}

export function useAdminBusinessNotifications(
  businessId: string,
  filters: AdminNotificationFilters,
  options: { client?: ApiClient; manager?: SessionManager } = {},
) {
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return useInfiniteQuery({
    queryKey: adminKeys.notifications(businessId, filters),
    enabled: Boolean(businessId),
    queryFn: ({ pageParam, signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<{
            data: AdminNotification[];
            meta: { nextCursor: string | null; hasMore: boolean };
          }>(`/v1/admin/businesses/${businessId}/notifications`, {
            query: {
              from: filters.from || undefined,
              to: filters.to || undefined,
              type: filters.type || undefined,
              limit: 20,
              cursor: pageParam,
            },
            signal,
          }),
        { method: "GET" },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined,
    select: (result) => result.pages.flatMap((page) => page.data),
  });
}
