/*
 * Signed-in placeholder page body (Web PLAN 3.3, owner decision D13).
 *
 * The Session Center is the signed-in entry point and owns first-business
 * creation or workspace selection through BusinessAccessPanel. It keeps the
 * sign-out action reachable without turning the POS dashboard into an auth
 * screen; route protection lives in PosRouteGuard.
 * While the restore attempt runs it shows the loading status instead of
 * bouncing a reloading user to login. The session center owns its own
 * vertical workspace so the two cards remain reachable on short phones
 * without changing the fixed POS shell or bottom dock.
 */
"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import { BusinessAccessPanel } from "@/features/businesses/components/business-access-panel";
import { SignOutButton } from "./sign-out-button";
import { PosOsLoader } from "@/components/layout/pos-os-loader";

export function SignedInPlaceholder() {
  const t = useTranslations("Auth.signedIn");
  const tCommon = useTranslations("Auth.common");
  const state = useSessionState();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "signed-out") {
      router.replace("/login");
    }
  }, [state.status, router]);

  return (
    <main
      data-session-center="true"
      className="pos-os-scrollbar flex h-full min-h-0 min-w-0 items-start justify-center overflow-y-auto overscroll-contain px-3 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 sm:pb-[calc(2rem+env(safe-area-inset-bottom))] sm:items-center"
    >
      {state.status === "signed-in" ? (
        <div className="flex w-full min-w-0 flex-col items-center gap-4 sm:gap-5">
          <BusinessAccessPanel />
          <section className="flex w-full max-w-lg min-w-0 flex-col gap-5 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
                {t("sessionLabel")}
              </p>
              <h1 className="mt-2 text-3xl font-semibold break-words">
                {t("title")}
              </h1>
            </div>
            <p className="text-base break-words text-muted-foreground">
              {t("body")}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/dashboard"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 py-3 text-base font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("openDashboard")}
              </Link>
              <SignOutButton className="sm:flex-1" />
            </div>
          </section>
        </div>
      ) : (
        <PosOsLoader label={tCommon("loading")} fullScreen={false} />
      )}
    </main>
  );
}
