/*
 * Login page body (Web PLAN 3.3). Client wrapper around LoginForm that
 * owns the session-state branches the form itself must not know about:
 * while the restore attempt runs it shows a loading status (never the
 * signed-out form flashing in and out), an already signed-in visitor is
 * redirected to the signed-in placeholder (D13, not a general guard —
 * those are item 3.5), and the optional `notice=account-created` segment
 * parameter from the register auto-login fallback (D12) renders the
 * translated success banner above the form.
 */
"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useRouter } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import { LoginForm } from "./login-form";

export type LoginNotice = "account-created";

export function LoginPageContent({ notice }: { notice?: LoginNotice }) {
  const t = useTranslations("Auth.login");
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

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {notice === "account-created" && (
        <Banner variant="success" title={t("accountCreated")} />
      )}
      <LoginForm />
    </div>
  );
}
