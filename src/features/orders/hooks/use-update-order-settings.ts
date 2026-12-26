/* The owner turns automatic acceptance of staff orders on or off. */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { orderSettingsKeys } from "../keys";
import type { OrderSettings } from "./use-order-settings";

export function useUpdateOrderSettings({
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
    mutationFn: (autoAcceptOrders: boolean) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).patch<OrderSettings>(
            "/v1/order-settings",
            { autoAcceptOrders },
          ),
        { method: "PATCH" },
      ),
    onSuccess: (settings) => {
      queryClient.setQueryData(orderSettingsKeys.all(businessId), settings);
    },
  });
}
