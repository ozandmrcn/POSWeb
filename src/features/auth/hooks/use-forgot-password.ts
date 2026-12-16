/*
 * Password-reset request hook (Web PLAN 3.6). The backend always returns
 * the same accepted response for a valid request so the form can show a
 * generic message without revealing whether an email exists.
 */
"use client";

import { mutationOptions, useMutation } from "@tanstack/react-query";
import { apiClient, type ApiClient } from "@/lib/api/client";
import type {
  ForgotPasswordRequest,
  ForgotPasswordResponse,
} from "@/lib/api/types";
import { authKeys } from "../keys";

export interface ForgotPasswordOptions {
  client?: ApiClient;
}

export function forgotPasswordMutationOptions(
  options: ForgotPasswordOptions = {},
) {
  const client = options.client ?? apiClient;
  return mutationOptions({
    mutationKey: authKeys.forgotPassword(null),
    mutationFn: (input: ForgotPasswordRequest) =>
      client.post<ForgotPasswordResponse>("/v1/auth/password/forgot", input, {
        withAuth: false,
      }),
  });
}

export function useForgotPassword(options: ForgotPasswordOptions = {}) {
  return useMutation(forgotPasswordMutationOptions(options));
}
