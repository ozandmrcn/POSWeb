/* Patches the loaded pages, so read and dismissed show before a refetch. */
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { notificationKeys } from "./keys";
import type { NotificationPage, UserNotification } from "./types";

export function patchNotifications(
  queryClient: QueryClient,
  businessId: string | null,
  unreadCount: number,
  patch: (rows: UserNotification[]) => UserNotification[],
) {
  queryClient.setQueryData<InfiniteData<NotificationPage>>(
    notificationKeys.list(businessId),
    (current) =>
      current && {
        ...current,
        pages: current.pages.map((page) => ({
          ...page,
          unreadCount,
          data: patch(page.data),
        })),
      },
  );
}
