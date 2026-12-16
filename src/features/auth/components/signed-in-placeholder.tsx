/*
 * Signed-in placeholder page body (Web PLAN 3.3, owner decision D13).
 *
 * Until item 3.4 (first business / business switching) and item 3.5
 * (route protection and access state) exist, every signed-in user — with
 * or without a business — lands here: a plain statement that sign-in
 * worked plus a sign-out button. This component is replaced by 3.4/3.5;
 * it intentionally contains no route guard beyond sending a signed-out
 * visitor back to login so the placeholder never renders as if signed in.
 * While the restore attempt runs it shows the loading status instead of
 * bouncing a reloading user to login.
 */
"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import { BusinessAccessPanel } from "@/features/businesses/components/business-access-panel";
import { SignOutButton } from "./sign-out-button";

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
      className="flex h-full min-w-0 items-start justify-center px-4 py-6 sm:items-center sm:px-6 sm:py-8"
    >
      {state.status === "signed-in" ? (
        <div className="flex w-full min-w-0 flex-col items-center gap-5">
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
        <p role="status" className="text-base text-muted-foreground">
          {tCommon("loading")}
        </p>
      )}
    </main>
  );
}
