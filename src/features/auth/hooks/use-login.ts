/*
 * Login mutation hook (Web PLAN 3.1b/3.3, decisions D2 + D7).
 *
 * The browser calls ONLY our `/api/auth/login` route handler: it forwards
 * the credentials to the backend, stores the refresh token in the httpOnly
 * cookie and returns the remaining fields. The stripped body therefore
 * matches `Omit<AuthTokens, "refreshToken">` — a refresh token never
 * reaches browser JavaScript. On success the access token (and only it)
 * is adopted into the in-memory SessionManager; the full stripped body is
 * returned so callers can read `activeBusinessId`/`businesses` (the
 * claim-less distinction matters from item 3.4 on; 3.3 lands everyone on
 * the same placeholder per D13). The password exists only in the request
 * body for this call; nothing here stores or logs it.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { AuthTokens, LoginRequest } from "@/lib/api/types";
import {
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { authKeys } from "../keys";
import { sameOriginAuthClient } from "./auth-client";

/** Body returned by `/api/auth/login`: backend tokens minus the cookie-only refresh token. */
export type LoginResponse = Omit<AuthTokens, "refreshToken">;

export interface LoginOptions {
  client?: ApiClient;
  manager?: SessionManager;
}

export function loginMutationOptions(options: LoginOptions = {}) {
  const client = options.client ?? sameOriginAuthClient;
  const manager = options.manager ?? defaultSession;
  return mutationOptions({
    mutationKey: authKeys.login(null),
    mutationFn: async (input: LoginRequest): Promise<LoginResponse> => {
      const body = await client.post<LoginResponse>("/api/auth/login", input, {
        withAuth: false,
      });
      manager.adoptTokens({
        accessToken: body.accessToken,
        expiresIn: body.expiresIn,
      });
      return body;
    },
  });
}

export function useLogin(options: LoginOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...loginMutationOptions(options),
    onSuccess: async () => {
      // A new identity must never read the previous user's cached server data.
      // Remove it before the post-login `me` request decides where to route.
      queryClient.removeQueries({ queryKey: ["business"] });
      await queryClient.invalidateQueries({ queryKey: ["business"] });
    },
  });
}
