/* Shown in place of the money screens while online payments are not open. */
"use client";

import { useTranslations } from "next-intl";

export function OnlinePaymentsSoon() {
  const t = useTranslations("Balances");
  return (
    <div className="rounded-3xl border border-dashed bg-card p-6 text-center">
      <p className="text-xl font-semibold">{t("soonTitle")}</p>
      <p className="mt-2 text-base text-muted-foreground">{t("soonBody")}</p>
    </div>
  );
}
