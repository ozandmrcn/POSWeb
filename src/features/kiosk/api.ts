/*
 * The kiosk tablet's own calls. Its access token lives in memory; the device
 * secret stays in an httpOnly cookie behind the route handlers.
 */
"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  CallInput,
  GuestCall,
  GuestOrder,
  GuestOrderItem,
} from "@/features/guest/api";
import type { PublicMenu } from "@/features/public-menu/types";
import { ApiError, createApiClient } from "@/lib/api/client";

export interface KioskMenu {
  isOpen: boolean;
  canCallWaiter: boolean;
  menu: PublicMenu | null;
}

/** A same-origin route handler call; errors become `ApiError`. */
export async function kioskRoute<T>(
  path: "pair" | "token" | "unpair",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api/kiosk/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const answer = (await response.json().catch(() => null)) as
    (T & { error?: { code?: string } }) | null;
  if (!response.ok || !answer) {
    throw new ApiError({
      status: response.status,
      code: (answer?.error?.code ?? "INTERNAL_ERROR") as never,
      message: "The kiosk request failed.",
    });
  }
  return answer;
}

/** A client that asks for a new token shortly before the old one expires. */
export function createKioskClient() {
  let token: { value: string; until: number } | null = null;
  return createApiClient({
    getAccessToken: async () => {
      if (!token || Date.now() > token.until) {
        const fresh = await kioskRoute<{
          accessToken: string;
          expiresIn?: number;
        }>("token");
        token = {
          value: fresh.accessToken,
          until: Date.now() + ((fresh.expiresIn ?? 600) - 60) * 1000,
        };
      }
      return token.value;
    },
  });
}

export function useKiosk() {
  const [client] = useState(createKioskClient);
  const menu = useQuery({
    queryKey: ["kiosk", "menu"],
    retry: false,
    refetchInterval: 60_000,
    queryFn: ({ signal }) =>
      client.get<KioskMenu>("/v1/kiosk/menu", { signal }),
  });
  const order = useMutation({
    mutationFn: ({
      idempotencyKey,
      ...input
    }: {
      billType: "COUNTER" | "TAKEAWAY";
      items: GuestOrderItem[];
      note?: string;
      idempotencyKey: string;
    }) =>
      client.post<GuestOrder>("/v1/kiosk/orders", input, { idempotencyKey }),
  });
  const call = useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: CallInput;
      idempotencyKey: string;
    }) => client.post<GuestCall>("/v1/kiosk/calls", input, { idempotencyKey }),
  });
  return { menu, order, call };
}

export function usePickupScreen(code: string) {
  const [client] = useState(() => createApiClient());
  return useQuery({
    queryKey: ["pickup-screen", code],
    refetchInterval: 5000,
    queryFn: ({ signal }) =>
      client.get<{ preparing: number[]; ready: number[] }>(
        `/v1/public/pickup-screen/${encodeURIComponent(code)}`,
        { withAuth: false, signal },
      ),
  });
}
