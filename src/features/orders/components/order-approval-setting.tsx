/*
 * Business setting on the settings screen: do orders of staff go straight to
 * the bill? The owner changes it; others only see it.
 */
"use client";

import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { SettingSwitch } from "@/components/setting-switch";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useOrderSettings } from "../hooks/use-order-settings";
import { useUpdateOrderSettings } from "../hooks/use-update-order-settings";

export function OrderApprovalSetting() {
  const t = useTranslations("OrderApproval");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const settings = useOrderSettings({ businessId });
  const update = useUpdateOrderSettings({ businessId });
  if (!settings.data) return null;
  const owner = me.data?.userRole === "OWNER";

  return (
    <section aria-labelledby="order-approval-title" className="space-y-3">
      <h2 id="order-approval-title" className="text-2xl font-semibold">
        {t("title")}
      </h2>
      <SettingSwitch
        label={t("label")}
        description={owner ? t("description") : t("ownerOnly")}
        checked={settings.data.autoAcceptOrders}
        disabled={
          !owner || me.data?.businessStatus !== "ACTIVE" || update.isPending
        }
        onChange={(next) => update.mutate(next)}
      />
      {update.isError && <Banner variant="error" title={t("error")} />}
    </section>
  );
}
