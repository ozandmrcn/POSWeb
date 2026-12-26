/*
 * Google sign-in (backend Phase 34): whether the backend offers it, and the
 * exchange of the ID token for our session through our own handler.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, type ApiClient } from "@/lib/api/client";
import {
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { sameOriginAuthClient } from "./auth-client";
import type { LoginResponse } from "./use-login";

export function useGoogleEnabled(
  options: { client?: ApiClient; configured?: boolean } = {},
) {
  const client = options.client ?? apiClient;
  return useQuery({
    queryKey: ["auth", "google"],
    enabled: options.configured ?? true,
    retry: false,
    queryFn: ({ signal }) =>
      client.get<{ enabled: boolean }>("/v1/auth/google", {
        withAuth: false,
        signal,
      }),
  });
}

export function useGoogleSignIn(
  options: { client?: ApiClient; manager?: SessionManager } = {},
) {
  const client = options.client ?? sameOriginAuthClient;
  const manager = options.manager ?? defaultSession;
  const queryClient = useQueryClient();
  return useMutation({
    // The token and password stay out of the mutation cache after use.
    gcTime: 0,
    mutationFn: async (input: { idToken: string; password?: string }) => {
      const body = await client.post<LoginResponse>("/api/auth/google", input, {
        withAuth: false,
      });
      manager.adoptTokens({
        accessToken: body.accessToken,
        expiresIn: body.expiresIn,
      });
      return body;
    },
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["business"] });
      await queryClient.invalidateQueries({ queryKey: ["business"] });
    },
  });
}
