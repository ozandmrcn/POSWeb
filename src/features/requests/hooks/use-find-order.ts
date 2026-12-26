/* One customer order by its number of today, for the cashier. */
"use client";

import { useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { requestKeys } from "../keys";
import type { TableRequest } from "../types";

export function useFindOrder(options: {
  businessId: string | null;
  orderNumber: number | null;
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return useQuery({
    queryKey: [
      ...requestKeys.all(options.businessId),
      "order-number",
      options.orderNumber,
    ],
    enabled: Boolean(options.businessId) && options.orderNumber !== null,
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<{ data: TableRequest[] }>("/v1/table-requests", {
            query: { orderNumber: options.orderNumber },
            signal,
          }),
        { method: "GET" },
      ),
  });
}
