/*
 * Admin subscription mutation hooks (Web PLAN 9.4).
 *
 * Each hook maps to exactly one audited backend endpoint. No subscription
 * status is changed optimistically; the history response is the authority.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  AdminManualSubscriptionDurationRequest,
  AdminManualSubscriptionReasonRequest,
  AdminManualSubscriptionRequest,
  AdminSubscriptionHistoryItem,
} from "@/lib/api/types";
import {
  adminSession,
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "../keys";

type Options = { client?: ApiClient; manager?: SessionManager };

function useAdminSubscriptionMutation<TRequest>(
  action: string,
  path: (businessId: string) => string,
  options: Options,
) {
  const queryClient = useQueryClient();
  const manager = options.manager ?? adminSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return useMutation({
    mutationKey: [...adminKeys.all(), "subscription", action],
    mutationFn: ({ businessId, ...body }: TRequest & { businessId: string }) =>
      manager.withSessionRetry(
        () => client.post<AdminSubscriptionHistoryItem>(path(businessId), body),
        { method: "POST" },
      ),
    onSuccess: async (_item, variables) => {
      await queryClient.invalidateQueries({
        queryKey: adminKeys.subscriptionHistory(variables.businessId),
      });
      await queryClient.invalidateQueries({
        queryKey: adminKeys.businessDetail(variables.businessId),
      });
    },
  });
}

export function useAdminGrantSubscription(options: Options = {}) {
  return useAdminSubscriptionMutation<AdminManualSubscriptionRequest>(
    "grant",
    (id) => `/v1/admin/businesses/${id}/subscriptions/grant`,
    options,
  );
}

export function useAdminExtendSubscription(options: Options = {}) {
  return useAdminSubscriptionMutation<AdminManualSubscriptionDurationRequest>(
    "extend",
    (id) => `/v1/admin/businesses/${id}/subscriptions/extend`,
    options,
  );
}

export function useAdminRevokeSubscription(options: Options = {}) {
  return useAdminSubscriptionMutation<AdminManualSubscriptionReasonRequest>(
    "revoke",
    (id) => `/v1/admin/businesses/${id}/subscriptions/revoke`,
    options,
  );
}

export function useAdminCancelSubscription(options: Options = {}) {
  return useAdminSubscriptionMutation<AdminManualSubscriptionReasonRequest>(
    "cancel",
    (id) => `/v1/admin/businesses/${id}/subscription/cancel`,
    options,
  );
}
