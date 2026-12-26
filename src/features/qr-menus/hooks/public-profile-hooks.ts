/*
 * What guests may read about the business (backend Phase 40). `PUT` replaces
 * every field and is the owner's.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { qrMenuKeys } from "../keys";

export const PROFILE_FIELDS = [
  "displayName",
  "city",
  "district",
  "address",
  "phone",
] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];
export type PublicProfileInput = Record<ProfileField, string | null>;
export type PublicProfile = PublicProfileInput & { slug: string | null };

interface Options {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

function context({ client, manager = defaultSession }: Options) {
  return { manager, client: client ?? createAuthenticatedClient(manager) };
}

const profileKey = (businessId: string | null) =>
  [...qrMenuKeys.all(businessId), "public-profile"] as const;

export function usePublicProfile(options: Options) {
  const { manager, client } = context(options);
  return useQuery({
    queryKey: profileKey(options.businessId),
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<PublicProfile>("/v1/public-profile", { signal }),
        { method: "GET" },
      ),
  });
}

export function useSavePublicProfile(options: Options) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PublicProfileInput) =>
      manager.withSessionRetry(
        () =>
          client.request<PublicProfile>({
            method: "PUT",
            path: "/v1/public-profile",
            body: input,
          }),
        { method: "PUT" },
      ),
    onSuccess: (profile) =>
      queryClient.setQueryData(profileKey(options.businessId), profile),
  });
}
