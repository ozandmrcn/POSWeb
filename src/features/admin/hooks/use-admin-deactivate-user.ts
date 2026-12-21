/*
 * Admin user deactivation hook (Web PLAN 9.5).
 *
 * Deactivation is an audited backend mutation that also revokes the user's
 * sessions. The detail query is refreshed after the 200 response.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { AdminDeactivateUserRequest } from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export function useAdminDeactivateUser(
  options: { client?: ApiClient; manager?: SessionManager } = {},
) {
  const queryClient = useQueryClient();
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return useMutation({
    mutationKey: [...adminKeys.all(), "user-deactivate"],
    mutationFn: ({
      userId,
      businessId,
      ...body
    }: AdminDeactivateUserRequest & { userId: string; businessId: string }) =>
      manager.withSessionRetry(
        () => {
          void businessId;
          return client.request<void>({
            method: "DELETE",
            path: `/v1/admin/users/${userId}`,
            body,
          });
        },
        { method: "DELETE" },
      ),
    onSuccess: async (_response, variables) => {
      await queryClient.invalidateQueries({
        queryKey: adminKeys.businessDetail(variables.businessId),
      });
    },
  });
}
