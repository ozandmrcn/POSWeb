/*
 * Admin business close mutation (Web PLAN 9.3).
 *
 * Closing is a backend-owned lifecycle transition. The reason is sent to the
 * audited admin endpoint and the returned business remains the source of
 * truth; the UI never changes status optimistically.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  AdminBusinessDto,
  AdminCloseBusinessRequest,
} from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export function useAdminCloseBusiness(
  options: {
    client?: ApiClient;
    manager?: SessionManager;
  } = {},
) {
  const queryClient = useQueryClient();
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);

  return useMutation({
    mutationKey: [...adminKeys.all(), "business-close"],
    mutationFn: ({
      businessId,
      reason,
    }: AdminCloseBusinessRequest & { businessId: string }) =>
      manager.withSessionRetry(
        () =>
          client.post<AdminBusinessDto>(
            `/v1/admin/businesses/${businessId}/close`,
            { reason },
          ),
        { method: "POST" },
      ),
    onSuccess: async (business) => {
      queryClient.setQueryData(
        adminKeys.businessDetail(business.businessId),
        business,
      );
      await queryClient.invalidateQueries({
        queryKey: [...adminKeys.all(), "businesses"],
      });
    },
  });
}
