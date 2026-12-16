/*
 * Cancel the active SaaS subscription (Web PLAN 3.1i, decision D7).
 *
 * The optional business id is the only tenant identifier this client may
 * send for billing. The backend proves active OWNER membership before using
 * it. The endpoint has no idempotency header in the OpenAPI contract, so it
 * is intentionally not replayed automatically by the session manager.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { CancelSubscriptionRequest } from "@/lib/api/types";
import { authKeys } from "@/features/auth/keys";
import { businessKeys } from "@/features/businesses/keys";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { planKeys } from "../keys";

export interface CancelSubscriptionOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export function cancelSubscriptionMutationOptions(
  options: CancelSubscriptionOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: planKeys.cancel(options.businessId ?? null),
    mutationFn: (input: CancelSubscriptionRequest = {}) =>
      client.post<void>("/v1/billing/subscriptions/cancel", input),
  });
}

export function useCancelSubscription(options: CancelSubscriptionOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...cancelSubscriptionMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: planKeys.all(options.businessId ?? null),
      });
      await queryClient.invalidateQueries({
        queryKey: businessKeys.detail(
          options.businessId ?? null,
          options.businessId ?? "none",
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: authKeys.me(options.businessId ?? null),
      });
    },
  });
}
