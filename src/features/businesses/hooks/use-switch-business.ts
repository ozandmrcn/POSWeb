/*
 * Switch-business mutation hook (Web PLAN 3.1c/3.4, decisions D2 + D7).
 *
 * `POST /v1/auth/switch-business` issues fresh tokens acting for the
 * target business, so — like create — the browser calls ONLY our
 * `/api/auth/switch-business` handler with the current access token
 * forwarded; the handler rotates the cookie and strips the body. On
 * success the new access token replaces the old in the SessionManager
 * (the old token is never sent again) and the tenant cache reset removes
 * + invalidates every `["business"]` entry, so no previous-tenant data
 * survives the switch. The business id in the body is the user's chosen
 * membership id from the list; the backend proves membership and answers
 * 404 otherwise — the client never invents tenant authority.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { SwitchBusinessRequest } from "@/lib/api/types";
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

export interface SwitchBusinessOptions {
  client?: ApiClient;
  manager?: SessionManager;
}

export function switchBusinessMutationOptions(
  options: SwitchBusinessOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createSameOriginAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: businessKeys.switch(null),
    mutationFn: async (
      input: SwitchBusinessRequest,
    ): Promise<BusinessTokenResponse> => {
      return manager.withSessionLock(async () => {
        const body = await client.post<BusinessTokenResponse>(
          "/api/auth/switch-business",
          input,
        );
        manager.adoptTokens({
          accessToken: body.accessToken,
          expiresIn: body.expiresIn,
        });
        return body;
      });
    },
  });
}

export function useSwitchBusiness(options: SwitchBusinessOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...switchBusinessMutationOptions(options),
    onSuccess: () => resetTenantQueries(queryClient),
  });
}
