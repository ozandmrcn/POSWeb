/*
 * Password-reset completion hook (Web PLAN 3.6). The backend consumes the
 * one-time six-digit code and revokes every existing session on success.
 */
"use client";

import { mutationOptions, useMutation } from "@tanstack/react-query";
import { apiClient, type ApiClient } from "@/lib/api/client";
import type {
  ResetPasswordRequest,
  ResetPasswordResponse,
} from "@/lib/api/types";
import { authKeys } from "../keys";

export interface ResetPasswordOptions {
  client?: ApiClient;
}

export function resetPasswordMutationOptions(
  options: ResetPasswordOptions = {},
) {
  const client = options.client ?? apiClient;
  return mutationOptions({
    mutationKey: authKeys.resetPassword(null),
    mutationFn: (input: ResetPasswordRequest) =>
      client.post<ResetPasswordResponse>("/v1/auth/password/reset", input, {
        withAuth: false,
      }),
  });
}

export function useResetPassword(options: ResetPasswordOptions = {}) {
  return useMutation(resetPasswordMutationOptions(options));
}
