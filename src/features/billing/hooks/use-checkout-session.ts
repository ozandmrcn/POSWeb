/*
 * Checkout session handoff (Web PLAN 4.2). The backend has no read endpoint
 * for the hosted form, so the mutation places its response in the TanStack
 * Query cache and this hook reads that in-memory value on the payment route.
 * Nothing is persisted and the provider token never enters the URL.
 */
"use client";

import { useQuery } from "@tanstack/react-query";
import type { CheckoutSession } from "@/lib/api/types";
import { planKeys } from "../keys";

export function useCheckoutSession(businessId: string | null) {
  return useQuery<CheckoutSession>({
    queryKey: planKeys.checkout(businessId),
    queryFn: async (): Promise<CheckoutSession> => {
      throw new Error("Checkout session is no longer available.");
    },
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    enabled: false,
  });
}
