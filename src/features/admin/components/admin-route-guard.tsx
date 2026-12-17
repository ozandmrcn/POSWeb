/*
 * Admin route guard (Web PLAN 9.1 / 9.2).
 *
 * Ensures protected admin screens only render for an authenticated admin
 * session. While `adminSession` is restoring from the httpOnly admin
 * refresh cookie, a loading skeleton is shown so there is no flash of
 * unauthenticated content. If restoration resolves to `unauthenticated`,
 * the user is redirected to `/admin/login`. Never reads or touches the
 * POS user session.
 */
"use client";

import { useEffect, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { adminSession, type SessionManager } from "@/lib/session/session";
import { useSessionState } from "@/lib/session/use-session-state";

export function AdminRouteGuard({
  children,
  manager = adminSession,
}: {
  children: ReactNode;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminBusinesses");
  const router = useRouter();
  const state = useSessionState(manager);

  useEffect(() => {
    if (state.status === "signed-out") {
      router.replace("/admin/login");
    }
  }, [router, state.status]);

  if (state.status === "restoring") {
    return (
      <div
        role="status"
        aria-label={t("guard.checkingSession")}
        className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6"
      >
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (state.status === "signed-out") {
    return null;
  }

  return <>{children}</>;
}
