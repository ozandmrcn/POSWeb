/* Marks some or all notifications read, for this person only. */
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

export type ReadNotificationsInput = { ids: string[] } | { all: true };

export function useReadNotifications({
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
    mutationFn: (input: ReadNotificationsInput) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).post<UnreadCount>(
            "/v1/notifications/read",
            input,
          ),
        { method: "POST" },
      ),
    onSuccess: ({ unreadCount }, input) => {
      const readAt = new Date().toISOString();
      patchNotifications(queryClient, businessId, unreadCount, (rows) =>
        rows.map((row) =>
          "all" in input || input.ids.includes(row.id)
            ? { ...row, readAt: row.readAt ?? readAt }
            : row,
        ),
      );
    },
  });
}
