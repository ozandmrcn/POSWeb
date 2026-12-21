/*
 * Admin user creation hook (Web PLAN 9.5).
 *
 * The backend returns a temporary password only from this creation response.
 * The hook passes that value to the UI and never persists or logs it.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  AdminCreateUserRequest,
  AdminCreateUserResponse,
} from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

export function useAdminCreateUser(
  options: { client?: ApiClient; manager?: SessionManager } = {},
) {
  const queryClient = useQueryClient();
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return useMutation({
    mutationKey: [...adminKeys.all(), "user-create"],
    mutationFn: ({
      businessId,
      ...body
    }: AdminCreateUserRequest & { businessId: string }) =>
      manager.withSessionRetry(
        () =>
          client.post<AdminCreateUserResponse>(
            `/v1/admin/businesses/${businessId}/users`,
            body,
          ),
        { method: "POST" },
      ),
    onSuccess: async (_response, variables) => {
      await queryClient.invalidateQueries({
        queryKey: adminKeys.businessDetail(variables.businessId),
      });
    },
  });
}
