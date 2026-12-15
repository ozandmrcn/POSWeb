/*
 * Register mutation hook (Web PLAN 3.1b/3.3, decision D7).
 *
 * `POST /v1/auth/register` creates the account ONLY (`name`, `email`,
 * `password`): the OpenAPI snapshot returns `RegisterResponseDto`
 * `{ user }` with no token and no business, even though the operation
 * summary still says "Register a business and its owner". Because the
 * response issues no refresh token, this call goes straight to the backend
 * with the shared client — no cookie handler is involved. Signing the new
 * user in afterwards is the register form's job (decision D12) via the
 * login hook, not this hook's: register itself must stay a pure
 * one-endpoint mutation that tests can pin down. Errors keep their stable
 * codes (`REGISTRATION_REJECTED` on 409); translating them for display is
 * `mapAuthError`'s job, never this hook's raw message.
 */
"use client";

import { mutationOptions, useMutation } from "@tanstack/react-query";
import { apiClient, type ApiClient } from "@/lib/api/client";
import type { RegisterRequest, RegisterResponse } from "@/lib/api/types";
import { authKeys } from "../keys";

export interface RegisterOptions {
  client?: ApiClient;
}

export function registerMutationOptions(options: RegisterOptions = {}) {
  const client = options.client ?? apiClient;
  return mutationOptions({
    mutationKey: authKeys.register(null),
    mutationFn: (input: RegisterRequest) =>
      client.post<RegisterResponse>("/v1/auth/register", input, {
        withAuth: false,
      }),
  });
}

export function useRegister(options: RegisterOptions = {}) {
  return useMutation(registerMutationOptions(options));
}
