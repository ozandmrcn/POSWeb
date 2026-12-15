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
import { useRouter } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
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
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {state.status === "signed-in" ? (
        <section className="mx-auto flex w-full max-w-md min-w-0 flex-col gap-5 rounded-3xl border bg-card p-5 text-card-foreground sm:p-8">
          <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
          <p className="text-base break-words text-muted-foreground">
            {t("body")}
          </p>
          <SignOutButton />
        </section>
      ) : (
        <p role="status" className="text-base text-muted-foreground">
          {tCommon("loading")}
        </p>
      )}
    </main>
  );
}
