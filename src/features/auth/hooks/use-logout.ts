/*
 * Logout mutation hook (Web PLAN 3.1b/3.3, decisions D2 + D7).
 *
 * Signing out goes through `SessionManager.signOut()`, which calls our
 * `/api/auth/logout` handler (the handler revokes the backend session with
 * the cookie's refresh token and clears the cookie even if the backend
 * fails) and always clears the in-memory access token. The browser never
 * sees or sends a refresh token itself. After the mutation succeeds the
 * hook removes every tenant-scoped query entry, so no server data from the
 * signed-out identity can flash into the next session.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { disablePush } from "@/features/push/device";
import {
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { authKeys } from "../keys";

export interface LogoutOptions {
  manager?: SessionManager;
}

export function logoutMutationOptions(options: LogoutOptions = {}) {
  const manager = options.manager ?? defaultSession;
  return mutationOptions({
    mutationKey: authKeys.logout(null),
    mutationFn: async () => {
      // The device stops receiving this person's messages first.
      await disablePush(manager).catch(() => {});
      await manager.signOut();
    },
  });
}

export function useLogout(options: LogoutOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...logoutMutationOptions(options),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["business"] });
    },
  });
}
