/*
 * Staff phone numbers of the active business (backend Phase 31). Numbers go
 * only in request bodies and answers: never in a URL, a key or storage.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { staffKeys } from "../keys";

export interface StaffPhone {
  id: string;
  name: string;
  role: string;
  customRoleName: string | null;
  phone: string | null;
}

interface Options {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

function context({ client, manager = defaultSession }: Options) {
  return { manager, client: client ?? createAuthenticatedClient(manager) };
}

/** Everyone's numbers, for `STAFF_PHONES_READ`. */
export function useStaffPhones(options: Options) {
  const { manager, client } = context(options);
  return useQuery({
    queryKey: staffKeys.phones(options.businessId),
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<{ data: StaffPhone[] }>("/v1/staff-phones", {
            query: { limit: 200 },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useOwnPhone(options: Options) {
  const { manager, client } = context(options);
  return useQuery({
    queryKey: staffKeys.ownPhone(options.businessId),
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<StaffPhone>("/v1/staff-phones/me", { signal }),
        { method: "GET" },
      ),
  });
}

/**
 * Saves one number; `memberId` "me" is one's own. Null clears it (owner only).
 */
export function useUpdatePhone(options: Options) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      memberId,
      phone,
    }: {
      memberId: string;
      phone: string | null;
    }) =>
      manager.withSessionRetry(
        () =>
          client.patch<StaffPhone>(`/v1/staff-phones/${memberId}`, { phone }),
        { method: "PATCH" },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: staffKeys.all(options.businessId),
      }),
  });
}
