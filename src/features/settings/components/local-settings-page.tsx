/*
 * Device-local settings screen. The controls are intentionally framed as
 * browser preferences; backend role and access state still filter every
 * application independently.
 */
"use client";

import {
  Check,
  CreditCard,
  LayoutGrid,
  PackageSearch,
  QrCode,
  ReceiptText,
  Settings2,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  readLocalLauncherSettings,
  saveLocalLauncherSettings,
  type LocalLauncherSettings,
  type OptionalLauncherApp,
  type QuickAccessApp,
} from "@/features/settings/local-settings";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";

const QUICK_ACCESS_OPTIONS: Array<{ key: QuickAccessApp; icon: LucideIcon }> = [
  { key: "staff", icon: UsersRound },
  { key: "staffWorkspace", icon: LayoutGrid },
  { key: "stock", icon: PackageSearch },
  { key: "qrMenus", icon: QrCode },
  { key: "subscription", icon: CreditCard },
  { key: "settings", icon: Settings2 },
];

export function LocalSettingsPage() {
  const t = useTranslations("LocalSettings");
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const [settings, setSettings] = useState<LocalLauncherSettings>(
    DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setSettings(readLocalLauncherSettings());
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function toggle(app: OptionalLauncherApp) {
    const next = { ...settings, [app]: !settings[app] };
    saveLocalLauncherSettings(next);
    setSettings(next);
  }

  function canUseQuickAccess(key: QuickAccessApp) {
    const role = me.data?.userRole;
    if (key === "staff" || key === "subscription") return role === "OWNER";
    if (key === "staffWorkspace")
      return role === "CASHIER" || role === "WAITER";
    if (key === "stock" || key === "qrMenus")
      return role === "OWNER" || role === "CASHIER";
    return key === "settings";
  }

  function toggleQuickAccess(app: QuickAccessApp) {
    const nextApps = settings.quickAccessApps.includes(app)
      ? settings.quickAccessApps.filter((item) => item !== app)
      : [...settings.quickAccessApps, app];
    const next = { ...settings, quickAccessApps: nextApps };
    saveLocalLauncherSettings(next);
    setSettings(next);
  }

  return (
    <main
      data-local-settings="true"
      className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-6 p-4 pb-8 sm:p-8 lg:p-10"
    >
      <header className="rounded-3xl border bg-card p-5 shadow-sm sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-prose text-base leading-7 text-muted-foreground">
          {t("body")}
        </p>
      </header>

      <Banner
        variant="info"
        title={t("localOnlyTitle")}
        description={t("localOnlyBody")}
      />

      <section aria-labelledby="launcher-settings-title" className="space-y-4">
        <div>
          <h2 id="launcher-settings-title" className="text-2xl font-semibold">
            {t("launcherTitle")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("launcherBody")}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PreferenceToggle
            active={settings.stock}
            icon={PackageSearch}
            label={t("stockLabel")}
            description={t("stockDescription")}
            onToggle={() => toggle("stock")}
            toggleLabel={t("toggleLabel", { app: t("stockLabel") })}
          />
          <PreferenceToggle
            active={settings.qrMenus}
            icon={QrCode}
            label={t("qrMenusLabel")}
            description={t("qrMenusDescription")}
            onToggle={() => toggle("qrMenus")}
            toggleLabel={t("toggleLabel", { app: t("qrMenusLabel") })}
          />
          <PreferenceToggle
            active={settings.receiptActions}
            icon={ReceiptText}
            label={t("receiptActionsLabel")}
            description={t("receiptActionsDescription")}
            onToggle={() => {
              const next = {
                ...settings,
                receiptActions: !settings.receiptActions,
              };
              saveLocalLauncherSettings(next);
              setSettings(next);
            }}
            toggleLabel={t("toggleLabel", {
              app: t("receiptActionsLabel"),
            })}
          />
        </div>
      </section>

      <section aria-labelledby="dock-settings-title" className="space-y-4">
        <div>
          <h2 id="dock-settings-title" className="text-2xl font-semibold">
            {t("dockTitle")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("dockBody")}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {QUICK_ACCESS_OPTIONS.filter(({ key }) => canUseQuickAccess(key)).map(
            ({ key, icon: Icon }) => (
              <PreferenceToggle
                key={key}
                active={settings.quickAccessApps.includes(key)}
                icon={Icon}
                label={t(`quickAccess.${key}.label`)}
                description={t(`quickAccess.${key}.description`)}
                onToggle={() => toggleQuickAccess(key)}
                toggleLabel={t("toggleLabel", {
                  app: t(`quickAccess.${key}.label`),
                })}
              />
            ),
          )}
        </div>
        <p className="text-sm text-muted-foreground">{t("dockCoreNote")}</p>
      </section>

      <p className="text-sm text-muted-foreground">{t("authorityNote")}</p>
    </main>
  );
}

function PreferenceToggle({
  active,
  icon: Icon,
  label,
  description,
  onToggle,
  toggleLabel,
}: {
  active: boolean;
  icon: LucideIcon;
  label: string;
  description: string;
  onToggle: () => void;
  toggleLabel: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={toggleLabel}
      onClick={onToggle}
      className="flex min-h-32 items-start gap-4 rounded-3xl border bg-card p-5 text-left shadow-sm transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-3 text-lg font-semibold">
          <span>{label}</span>
          {active && (
            <Check
              aria-hidden="true"
              className="size-5 shrink-0 text-primary"
            />
          )}
        </span>
        <span className="mt-2 block text-base text-muted-foreground">
          {description}
        </span>
      </span>
    </button>
  );
}
