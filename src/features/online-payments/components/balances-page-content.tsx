/* The owner's online money, reachable also after the subscription ended. */
"use client";

import { useTranslations } from "next-intl";
import { useMe } from "@/features/auth/hooks/use-me";
import { ONLINE_PAYMENTS_AVAILABLE } from "@/lib/features";
import { useSessionState } from "@/lib/session/use-session-state";
import { MoneyPanel } from "./money-panel";
import { OnlinePaymentsSoon } from "./online-payments-soon";

export function BalancesPageContent() {
  const t = useTranslations("Balances");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-base text-muted-foreground">{t("body")}</p>
      {!ONLINE_PAYMENTS_AVAILABLE ? (
        <OnlinePaymentsSoon />
      ) : me.data?.userRole === "OWNER" ? (
        <MoneyPanel surface={{ kind: "owner", businessId }} />
      ) : (
        me.data && <p className="text-base">{t("ownerOnly")}</p>
      )}
    </main>
  );
}
