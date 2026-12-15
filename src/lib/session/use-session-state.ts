/*
 * React binding for the SessionManager (owner decision D11, plan 3.3).
 *
 * `useSyncExternalStore` is the correct primitive for an external store
 * with subscribe/getState: React re-renders only when the manager
 * notifies. Its contract requires `getSnapshot` to return a CACHED value
 * between notifications — `SessionManager.getState()` guarantees that
 * (stable objects per state, see session.ts), and the server snapshot is
 * the `restoring` state so server HTML never claims signed-in or
 * signed-out before the client restore attempt has run.
 */
"use client";

import { useSyncExternalStore } from "react";
import {
  session as defaultSession,
  type SessionManager,
  type SessionState,
} from "./session";

const SERVER_STATE: SessionState = { status: "restoring" };

export function useSessionState(
  manager: SessionManager = defaultSession,
): SessionState {
  return useSyncExternalStore(
    (onStoreChange) => manager.subscribe(onStoreChange),
    () => manager.getState(),
    () => SERVER_STATE,
  );
}
