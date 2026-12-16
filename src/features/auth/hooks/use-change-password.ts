/*
 * Authenticated password-change hook (Web PLAN 3.6). This mutation sends
 * only the in-memory access token and leaves the current session active; the
 * backend revokes all other sessions after a successful change.
 */
"use client";

import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ChangePasswordRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { authKeys } from "../keys";

export interface ChangePasswordOptions {
  client?: ApiClient;
  manager?: SessionManager;
}

export function changePasswordMutationOptions(
  options: ChangePasswordOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: authKeys.changePassword(null),
    mutationFn: (input: ChangePasswordRequest) =>
      client.post<void>("/v1/auth/password/change", input),
  });
}

export function useChangePassword(options: ChangePasswordOptions = {}) {
  return useMutation(changePasswordMutationOptions(options));
}
