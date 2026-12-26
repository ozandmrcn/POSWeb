/* The per-device notification switch on the settings screen. */
"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { SettingSwitch } from "@/components/setting-switch";
import { ApiError } from "@/lib/api/client";
import {
  currentSubscription,
  disablePush,
  enablePush,
  pushSupported,
} from "./device";

type Notice = "denied" | "unavailable" | "error" | null;

export function PushSetting() {
  const t = useTranslations("Push");
  const locale = useLocale();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    queueMicrotask(() => setSupported(pushSupported()));
    void currentSubscription().then((subscription) =>
      setOn(Boolean(subscription) && Notification.permission === "granted"),
    );
  }, []);

  const change = async (next: boolean) => {
    setBusy(true);
    setNotice(null);
    try {
      if (!next) {
        await disablePush();
        setOn(false);
      } else {
        const result = await enablePush(locale);
        setOn(result === "on");
        if (result !== "on") setNotice(result);
      }
    } catch (error) {
      setNotice(
        error instanceof ApiError && error.code === "FEATURE_DISABLED"
          ? "unavailable"
          : "error",
      );
    } finally {
      setBusy(false);
    }
  };

  if (supported === null) return null;
  return (
    <section className="flex flex-col gap-2">
      <SettingSwitch
        label={t("label")}
        description={t(supported ? "hint" : "unsupported")}
        checked={on}
        disabled={busy || !supported}
        onChange={(value) => void change(value)}
      />
      {notice && <Banner variant="warning" title={t(notice)} />}
    </section>
  );
}
