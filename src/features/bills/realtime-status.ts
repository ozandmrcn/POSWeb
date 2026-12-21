/*
 * Small framework-free store for the active POS Socket.IO connection. The
 * route guard owns the socket lifecycle, while dashboard and settings surfaces
 * subscribe to this store without creating a second socket or storing tokens.
 */

import { useSyncExternalStore } from "react";

export type RealtimeStatus =
  "connecting" | "connected" | "disconnected" | "error";

type RealtimeStatusListener = () => void;

let status: RealtimeStatus = "disconnected";
let connectionSequence = 0;
const listeners = new Set<RealtimeStatusListener>();

function notify(): void {
  for (const listener of listeners) listener();
}

function setStatus(nextStatus: RealtimeStatus): void {
  if (status === nextStatus) return;
  status = nextStatus;
  notify();
}

export function beginRealtimeConnection(): {
  setStatus: (nextStatus: RealtimeStatus) => void;
  end: () => void;
} {
  const connectionId = ++connectionSequence;
  setStatus("connecting");

  return {
    setStatus: (nextStatus) => {
      if (connectionId === connectionSequence) setStatus(nextStatus);
    },
    end: () => {
      if (connectionId === connectionSequence) setStatus("disconnected");
    },
  };
}

export function subscribeRealtimeStatus(
  listener: RealtimeStatusListener,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getRealtimeStatus(): RealtimeStatus {
  return status;
}

export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(
    subscribeRealtimeStatus,
    getRealtimeStatus,
    getRealtimeStatus,
  );
}
