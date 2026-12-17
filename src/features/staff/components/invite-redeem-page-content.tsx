/*
 * Invite redemption page content (Web PLAN 7.2). Client wrapper around
 * the redemption form that handles the signed-out/signed-in session
 * branches: an already signed-in visitor is redirected to the
 * signed-in placeholder (item 3.5), and the form is shown for
 * signed-out visitors.
 */
"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useSessionState } from "@/lib/session/use-session-state";
import { InviteRedeemForm } from "./invite-redeem-form";

export function InviteRedeemPageContent() {
  const t = useTranslations("InviteRedeem");
  const state = useSessionState();

  if (state.status !== "signed-out") {
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
  }

  return (
    <Suspense
      fallback={<PosOsLoader label={t("loading")} fullScreen={false} />}
    >
      <InviteRedeemForm />
    </Suspense>
  );
}
