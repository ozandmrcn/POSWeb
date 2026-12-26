/*
 * Whether staff orders go onto the bill at once or wait for approval. Every
 * staff member may read it (backend Phase 29).
 */
"use client";

import { useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { orderSettingsKeys } from "../keys";

export interface OrderSettings {
  autoAcceptOrders: boolean;
  updatedAt: string | null;
}

export function useOrderSettings({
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
  return useQuery({
    queryKey: orderSettingsKeys.all(businessId),
    enabled: enabled && Boolean(businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).get<OrderSettings>(
            "/v1/order-settings",
            { signal },
          ),
        { method: "GET" },
      ),
  });
}
