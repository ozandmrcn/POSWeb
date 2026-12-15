/*
 * Session provider (plan 3.3): triggers the one-time restore on app start.
 *
 * On mount it asks the SessionManager to restore from the refresh cookie
 * (`POST /api/auth/refresh`): the access token is memory-only, so after a
 * full reload this is the only way back to a signed-in state. Rendering is
 * NOT blocked — children render immediately and screens read the
 * `restoring` state via `useSessionState` until the attempt resolves, so
 * there is no signed-out flash. `restoreSession()` is single-flight, so a
 * StrictMode double-effect in development still refreshes only once. With
 * no cookie the handler answers 401 itself and no backend call is made.
 */
"use client";

import { useEffect, type ReactNode } from "react";
import { session } from "@/lib/session/session";

export function SessionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void session.restoreSession();
  }, []);

  return <>{children}</>;
}
