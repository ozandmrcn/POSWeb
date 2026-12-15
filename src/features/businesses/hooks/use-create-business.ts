/*
 * Create-business mutation hook (Web PLAN 3.1c/3.4, decisions D2 + D7).
 *
 * `POST /v1/businesses` issues fresh tokens (the new business becomes the
 * active one when the session had none), so the browser calls ONLY our
 * `/api/auth/businesses` handler with the current access token forwarded:
 * the handler stores the rotated refresh token in the httpOnly cookie and
 * strips it from the body. On success the new access token is adopted
 * into the SessionManager, the stripped body is returned, and the tenant
 * cache reset runs (the claim-less identity gains its first tenant, so
 * every `me`/business entry must refetch). The name limit (trimmed,
 * 2-120) is enforced by the form for instant feedback; the backend
 * remains the authority.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { CreateBusinessRequest } from "@/lib/api/types";
import { createSameOriginAuthenticatedClient } from "@/features/auth/hooks/auth-client";
import {
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { businessKeys } from "../keys";
import {
  resetTenantQueries,
  type BusinessTokenResponse,
} from "./business-tokens";

export interface CreateBusinessOptions {
  client?: ApiClient;
  manager?: SessionManager;
}

export function createBusinessMutationOptions(
  options: CreateBusinessOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createSameOriginAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: businessKeys.create(null),
    mutationFn: async (
      input: CreateBusinessRequest,
    ): Promise<BusinessTokenResponse> => {
      const body = await client.post<BusinessTokenResponse>(
        "/api/auth/businesses",
        input,
      );
      manager.adoptTokens({
        accessToken: body.accessToken,
        expiresIn: body.expiresIn,
      });
      return body;
    },
  });
}

export function useCreateBusiness(options: CreateBusinessOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...createBusinessMutationOptions(options),
    onSuccess: () => resetTenantQueries(queryClient),
  });
}
