/*
 * React hook for realtime bill updates (Web PLAN 5.4).
 *
 * Manages the `/ws` Socket.IO lifecycle for the active business: connects
 * only when signed in with a non-null `businessId` (claim-less tokens are
 * rejected by the gateway) and tears down / reconnects when the active
 * business changes or the component unmounts.
 */
"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { useSessionState } from "@/lib/session/use-session-state";
import { connectBillRealtime, type SocketFactory } from "../realtime";

export interface UseBillRealtimeOptions {
  businessId: string | null | undefined;
  enabled?: boolean;
  manager?: SessionManager;
  origin?: string;
  socketFactory?: SocketFactory;
  userId?: string | null;
}

export function useBillRealtime({
  businessId,
  enabled = true,
  manager = defaultSession,
  origin,
  socketFactory,
  userId = null,
}: UseBillRealtimeOptions): void {
  const queryClient = useQueryClient();
  const sessionState = useSessionState(manager);
  const signedIn = sessionState.status === "signed-in";

  useEffect(() => {
    if (!enabled || !signedIn || !businessId) {
      return undefined;
    }
    return connectBillRealtime({
      businessId,
      manager,
      queryClient,
      origin,
      socketFactory,
      userId,
    });
  }, [
    businessId,
    enabled,
    manager,
    origin,
    queryClient,
    signedIn,
    socketFactory,
    userId,
  ]);
}
