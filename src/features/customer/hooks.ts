/* Customer account calls: sign in, own orders, claim one, delete. */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { GuestOrder } from "@/features/guest/api";
import { ApiError, type ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  type SessionManager,
} from "@/lib/session/session";
import { customerSession } from "./session";

export interface Customer {
  id: string;
  name: string;
  email: string;
  hasPassword: boolean;
}

export type CustomerOrder = GuestOrder & {
  businessName: string;
  createdAt: string;
};

export function useCustomer(
  manager: SessionManager = customerSession,
  injected?: ApiClient,
) {
  const [client] = useState(
    () => injected ?? createAuthenticatedClient(manager),
  );
  const queryClient = useQueryClient();

  const signIn = useMutation({
    gcTime: 0,
    mutationFn: async ({
      mode,
      ...body
    }: {
      mode: "login" | "register";
      email: string;
      password: string;
      name?: string;
    }) => {
      const response = await fetch(`/api/customer/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const answer = (await response.json().catch(() => null)) as {
        accessToken?: string;
        expiresIn?: number;
        error?: { code?: string };
      } | null;
      if (!response.ok || !answer?.accessToken || !answer.expiresIn) {
        throw new ApiError({
          status: response.status,
          code: (answer?.error?.code ?? "INTERNAL_ERROR") as never,
          message: "Sign-in failed.",
        });
      }
      manager.adoptTokens({
        accessToken: answer.accessToken,
        expiresIn: answer.expiresIn,
      });
    },
  });

  const me = (enabled: boolean) => ({
    queryKey: ["customer", "me"],
    enabled,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      manager.withSessionRetry(
        () => client.get<Customer>("/v1/customer/me", { signal }),
        { method: "GET" },
      ),
  });

  const claim = useMutation({
    mutationFn: (orderCode: string) =>
      manager.withSessionRetry(
        () =>
          client.post(
            `/v1/customer/orders/${encodeURIComponent(orderCode)}/claim`,
          ),
        { method: "POST" },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["customer", "orders"] }),
  });

  const remove = useMutation({
    gcTime: 0,
    mutationFn: (password: string) =>
      manager.withSessionRetry(
        () =>
          client.post("/v1/customer/me/delete", {
            ...(password && { password }),
          }),
        { method: "POST" },
      ),
    onSuccess: async () => {
      await manager.signOut();
      queryClient.removeQueries({ queryKey: ["customer"] });
    },
  });

  const signOut = async () => {
    await manager.signOut();
    queryClient.removeQueries({ queryKey: ["customer"] });
  };

  return { client, manager, signIn, me, claim, remove, signOut };
}

export function useCustomerProfile(
  api: ReturnType<typeof useCustomer>,
  enabled: boolean,
) {
  return useQuery(api.me(enabled));
}

export function useCustomerOrders(
  api: ReturnType<typeof useCustomer>,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["customer", "orders"],
    enabled,
    queryFn: ({ signal }) =>
      api.manager.withSessionRetry(
        () =>
          api.client.get<{ data: CustomerOrder[] }>("/v1/customer/orders", {
            query: { limit: 50 },
            signal,
          }),
        { method: "GET" },
      ),
  });
}
