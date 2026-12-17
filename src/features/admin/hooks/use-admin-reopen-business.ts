/*
 * Admin business reopen mutation (Web PLAN 9.3).
 *
 * Reopening also requires an audited reason. The server response is written to
 * the detail cache before related business lists are refreshed.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  AdminBusinessDto,
  AdminReopenBusinessRequest,
} from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export function useAdminReopenBusiness(
  options: {
    client?: ApiClient;
    manager?: SessionManager;
  } = {},
) {
  const queryClient = useQueryClient();
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);

  return useMutation({
    mutationKey: [...adminKeys.all(), "business-reopen"],
    mutationFn: ({
      businessId,
      reason,
    }: AdminReopenBusinessRequest & { businessId: string }) =>
      manager.withSessionRetry(
        () =>
          client.post<AdminBusinessDto>(
            `/v1/admin/businesses/${businessId}/reopen`,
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
