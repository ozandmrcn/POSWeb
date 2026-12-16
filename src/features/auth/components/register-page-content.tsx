/*
 * Register page body (Web PLAN 3.3). Same session branches as the login
 * wrapper: loading while restore runs, redirect to the signed-in
 * placeholder when already signed in (a second registration form for a
 * signed-in user would be a dead end), otherwise the RegisterForm. Route
 * guards in general are item 3.5; this is only the already-signed-in
 * courtesy redirect on the auth pages themselves.
 */
"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useSessionState } from "@/lib/session/use-session-state";
import { RegisterForm } from "./register-form";

export function RegisterPageContent() {
  const tCommon = useTranslations("Auth.common");
  const state = useSessionState();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "signed-in") {
      router.replace("/signed-in");
    }
  }, [state.status, router]);

  if (state.status !== "signed-out") {
    return <PosOsLoader label={tCommon("loading")} fullScreen={false} />;
  }

  return <RegisterForm />;
}
