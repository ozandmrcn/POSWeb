/*
 * Start hosted subscription checkout (Web PLAN 3.1i, decision D7).
 *
 * The backend owns plan prices, payment state and business ownership. This
 * hook only sends the checkout form data and returns the hosted iyzico form
 * session. A single idempotency key is created for each mutation intent and
 * reused by the session manager if the access token needs one refresh/replay.
 * Card data never enters this client.
 */
"use client";

import { mutationOptions, useMutation } from "@tanstack/react-query";
import { createIdempotencyKey, type ApiClient } from "@/lib/api/client";
import type {
  CheckoutSession,
  StartSubscriptionRequest,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { planKeys } from "../keys";

export interface StartSubscriptionOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface StartSubscriptionInput {
  input: StartSubscriptionRequest;
  idempotencyKey?: string;
}

export function startSubscriptionMutationOptions(
  options: StartSubscriptionOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: planKeys.checkout(options.businessId ?? null),
    mutationFn: ({ input, idempotencyKey }: StartSubscriptionInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<CheckoutSession>("/v1/billing/subscriptions", input, {
            idempotencyKey: key,
          }),
        { method: "POST", idempotencyKey: key },
      );
    },
  });
}

export function useStartSubscription(options: StartSubscriptionOptions = {}) {
  return useMutation(startSubscriptionMutationOptions(options));
}
