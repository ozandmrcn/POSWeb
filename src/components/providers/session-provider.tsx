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
 * Admin routes are handled separately (item 9.1): the user session must
 * never call its refresh handler on the admin surface; there the admin
 * session restores from its own admin cookie instead.
 */
"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { adminSession, session } from "@/lib/session/session";

function SessionRestoreEffect() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin")) {
      // The admin surface has its own cookie and manager (item 9.1);
      // the user session must never read or rotate the admin refresh
      // token, so only the admin session restores here.
      void adminSession.restoreSession();
      return;
    }
    void session.restoreSession();
  }, [pathname]);

  return null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <SessionRestoreEffect />
      </Suspense>
      {children}
    </>
  );
}
