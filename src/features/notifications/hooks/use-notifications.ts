/* The reader's notifications of the active business, newest first. */
"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { notificationKeys } from "../keys";
import type { NotificationPage } from "../types";

export function useNotifications({
  businessId,
  enabled = true,
  client,
  manager = defaultSession,
}: {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}) {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(businessId),
    enabled: enabled && Boolean(businessId),
    queryFn: ({ pageParam, signal }) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).get<NotificationPage>(
            "/v1/notifications",
            {
              query: { limit: 30, cursor: pageParam },
              signal,
            },
          ),
        { method: "GET" },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined,
    select: (result) => ({
      data: result.pages.flatMap((page) => page.data),
      unreadCount: result.pages[0]?.unreadCount ?? 0,
    }),
  });
}
