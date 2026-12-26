/* The owner's switch for the work counter, on the settings screen. */
"use client";

import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { SettingSwitch } from "@/components/setting-switch";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { Link } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  useUpdateWorkSettings,
  useWorkSettings,
} from "../hooks/use-work-settings";

export function WorkSetting() {
  const t = useTranslations("Work");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const owner = me.data?.userRole === "OWNER";
  const settings = useWorkSettings({ businessId, enabled: owner });
  const update = useUpdateWorkSettings({ businessId });
  if (!businessId) return null;

  return (
    <section aria-labelledby="work-setting-title" className="space-y-3">
      <h2 id="work-setting-title" className="text-2xl font-semibold">
        {t("title")}
      </h2>
      {owner && settings.data && (
        <SettingSwitch
          label={t("settingLabel")}
          description={t("settingDescription")}
          checked={settings.data.timeTrackingEnabled}
          disabled={me.data?.businessStatus !== "ACTIVE" || update.isPending}
          onChange={(next) => update.mutate(next)}
        />
      )}
      {update.isError && <Banner variant="error" title={t("settingError")} />}
      <Link
        href="/work"
        className="inline-flex min-h-11 items-center text-base font-medium text-primary underline underline-offset-4"
      >
        {mayUser(me.data, "SHIFTS_READ") ? t("allHours") : t("myHours")}
      </Link>
    </section>
  );
}
