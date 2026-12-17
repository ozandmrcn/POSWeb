/*
 * Admin logout mutation hook (Web PLAN 9.1).
 *
 * Signing out goes through `adminSession.signOut()`, which calls the
 * `/api/admin/auth/logout` handler (the handler revokes the backend
 * admin session with the admin refresh cookie and clears that cookie
 * even if the backend fails) and clears the in-memory admin access
 * token. After the mutation the hook drops every admin-scoped query
 * entry so no admin server data can flash into the next session.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { adminSession, type SessionManager } from "@/lib/session/session";
import { adminKeys } from "../keys";

export interface AdminLogoutOptions {
  manager?: SessionManager;
}

export function adminLogoutMutationOptions(options: AdminLogoutOptions = {}) {
  const manager = options.manager ?? adminSession;
  return mutationOptions({
    mutationKey: adminKeys.logout(),
    mutationFn: () => manager.signOut(),
  });
}

export function useAdminLogout(options: AdminLogoutOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...adminLogoutMutationOptions(options),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: adminKeys.all() });
    },
  });
}
