/*
 * What happens when the live connection delivers a record. The same record
 * may arrive twice, and one's own actions make no sound.
 */
import type { QueryClient } from "@tanstack/react-query";
import { notificationKeys } from "./keys";
import { playNotificationSound } from "./sound";
import type { NotificationRecord } from "./types";

export function createIncomingNotificationHandler({
  businessId,
  userId,
  queryClient,
  play = playNotificationSound,
}: {
  businessId: string;
  userId: string | null;
  queryClient: QueryClient;
  play?: () => void;
}) {
  const seen = new Set<string>();
  return (record: NotificationRecord) => {
    if (seen.has(record.id)) return;
    seen.add(record.id);
    if (!record.actorUserId || record.actorUserId !== userId) play();
    void queryClient.invalidateQueries({
      queryKey: notificationKeys.all(businessId),
    });
  };
}
