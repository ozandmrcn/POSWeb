/*
 * Admin subscription history read hook (Web PLAN 9.4).
 *
 * History is cursor-paginated by the backend. The component owns the loaded
 * pages while this hook keeps one authenticated endpoint call per cursor.
 */
"use client";

import { useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { AdminSubscriptionHistoryResponse } from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export function useAdminSubscriptionHistory(
  businessId: string,
  options: {
    cursor?: string | null;
    client?: ApiClient;
    manager?: SessionManager;
  } = {},
) {
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return useQuery({
    queryKey: adminKeys.subscriptionHistory(businessId, options.cursor),
    enabled: Boolean(businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<AdminSubscriptionHistoryResponse>(
            `/v1/admin/businesses/${businessId}/subscriptions`,
            {
              query: { cursor: options.cursor, limit: 20 },
              signal,
            },
          ),
        { method: "GET" },
      ),
  });
}
