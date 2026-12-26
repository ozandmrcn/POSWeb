/* Removes one notification from this person's list. */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { patchNotifications } from "../cache";
import type { UnreadCount } from "../types";

export function useDismissNotification({
  businessId,
  client,
  manager = defaultSession,
}: {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).post<UnreadCount>(
            `/v1/notifications/${id}/dismiss`,
          ),
        { method: "POST" },
      ),
    onSuccess: ({ unreadCount }, id) => {
      patchNotifications(queryClient, businessId, unreadCount, (rows) =>
        rows.filter((row) => row.id !== id),
      );
    },
  });
}
