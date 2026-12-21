/*
 * Admin login mutation hook (Web PLAN 9.1).
 *
 * The browser calls ONLY the `/api/admin/auth/login` route handler:
 * it forwards the credentials to the backend, stores the refresh token
 * in the httpOnly admin cookie, and returns the remaining fields.
 * On success the access token (and only it) is adopted into the
 * adminSession manager, which is the only admin token holder.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { AdminLoginRequest, AdminLoginResponse } from "@/lib/api/types";
import { adminSession, type SessionManager } from "@/lib/session/session";
import { adminKeys } from "../keys";
import { sameOriginAuthClient } from "@/features/auth/hooks/auth-client";

export interface AdminLoginOptions {
  client?: ApiClient;
  manager?: SessionManager;
}

export function adminLoginMutationOptions(options: AdminLoginOptions = {}) {
  const client = options.client ?? sameOriginAuthClient;
  const manager = options.manager ?? adminSession;
  return mutationOptions({
    mutationKey: adminKeys.login(),
    mutationFn: async (
      input: AdminLoginRequest,
    ): Promise<AdminLoginResponse> => {
      const body = await client.post<AdminLoginResponse>(
        "/api/admin/auth/login",
        input,
        { withAuth: false },
      );
      manager.adoptTokens({
        accessToken: body.accessToken,
        expiresIn: body.expiresIn,
      });
      return body;
    },
  });
}

export function useAdminLogin(options: AdminLoginOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...adminLoginMutationOptions(options),
    onSuccess: async () => {
      // A new admin identity must never keep stale admin query data.
      await queryClient.invalidateQueries({ queryKey: adminKeys.all() });
    },
  });
}
