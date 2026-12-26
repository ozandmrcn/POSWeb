/*
 * Device-local settings screen. The controls are intentionally framed as
 * browser preferences; backend role and access state still filter every
 * application independently. The one exception is `AreaSettings`: table areas
 * belong to the whole cafe, and that section says so.
 */
"use client";

import {
  Armchair,
  Barcode,
  BellRing,
  ChartNoAxesCombined,
  Check,
  CreditCard,
  FileText,
  PackageSearch,
  Percent,
  QrCode,
  ReceiptText,
  Building2,
  GripVertical,
  RotateCcw,
  UserRound,
  UtensilsCrossed,
  ContactRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { cn } from "@/lib/utils";
import { mayUser } from "@/features/permissions/may-user";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  readLocalLauncherSettings,
  saveLocalLauncherSettings,
  type LocalLauncherSettings,
  type LauncherApp,
  type OptionalLauncherApp,
} from "@/features/settings/local-settings";
import { FullscreenToggle } from "@/features/settings/components/fullscreen-toggle";
import { InstallAppButton } from "@/features/settings/components/install-app-button";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { resetDeviceSettings } from "@/features/settings/reset-device-settings";
import {
  draggedItemClassName,
  reorderItemClassName,
  useDragReorder,
} from "@/components/use-drag-reorder";
import { GuestOrderingSettings } from "@/features/customer-orders/components/guest-ordering-settings";
import { GooglePasswordHint } from "@/features/auth/components/google-password-hint";
import { PushSetting } from "@/features/push/push-setting";
import { OrderApprovalSetting } from "@/features/orders/components/order-approval-setting";
import { WorkSetting } from "@/features/work/components/work-setting";
import { AreaSettings } from "@/features/tables/components/area-settings";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { SystemStatusPanel } from "@/features/health/components/system-status-panel";

const LAUNCHER_OPTIONS: Array<{ key: LauncherApp; icon: LucideIcon }> = [
  { key: "tables", icon: Armchair },
  { key: "menu", icon: UtensilsCrossed },
  { key: "reports", icon: ChartNoAxesCombined },
  { key: "staff", icon: ContactRound },
  { key: "stock", icon: PackageSearch },
  { key: "qrMenus", icon: QrCode },
  { key: "requests", icon: BellRing },
  { key: "profile", icon: UserRound },
  { key: "subscription", icon: CreditCard },
];

export function LocalSettingsPage() {
  const t = useTranslations("LocalSettings");
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const [settings, setSettings] = useState<LocalLauncherSettings>(
    DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  );

  const [confirmReset, setConfirmReset] = useState(false);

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

  function canUseApp(key: LauncherApp) {
    const role = me.data?.userRole;
    if (key === "staff" || key === "subscription") return role === "OWNER";
    if (key === "tables") return mayUser(me.data, "TABLES_READ");
    if (key === "menu") return mayUser(me.data, "CATALOG_READ");
    if (key === "stock") return mayUser(me.data, "STOCK_READ");
    if (key === "qrMenus") return mayUser(me.data, "QR_MENUS_READ");
    if (key === "requests") return mayUser(me.data, "TABLE_REQUESTS_READ");
    if (key === "reports") return mayUser(me.data, "REPORTS_READ");
    return true;
  }

  function updateList(list: "navbarApps", apps: LauncherApp[]) {
    const next = { ...settings, [list]: apps };
    saveLocalLauncherSettings(next);
    setSettings(next);
  }

  function toggleApp(list: "navbarApps", app: LauncherApp) {
    if (app === "settings") return;
    const current = settings[list];
    updateList(
      list,
      current.includes(app)
        ? current.filter((item) => item !== app)
        : [...current, app],
    );
  }

  function moveApp(list: "navbarApps", app: LauncherApp, target: LauncherApp) {
    if (app === "settings" || target === "settings") return;
    const current = settings[list];
    const from = current.indexOf(app);
    const to = current.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;
    const next = [...current];
    next.splice(from, 1);
    next.splice(to, 0, app);
    updateList(list, next);
  }

  function moveAppByOffset(app: LauncherApp, offset: -1 | 1) {
    const current = settings.navbarApps;
    const target = current[current.indexOf(app) + offset];
    if (target) moveApp("navbarApps", app, target);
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

      {/* The same place as the building icon on the dashboard, in words. */}
      <Link
        href="/signed-in"
        className="flex min-h-20 items-center gap-4 rounded-3xl border bg-card p-4 shadow-sm transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Building2 aria-hidden="true" className="size-6" />
        </span>
        <span className="min-w-0">
          <span className="block text-lg font-semibold">
            {t("sessionTitle")}
          </span>
          <span className="block text-base text-muted-foreground">
            {t("sessionDescription")}
          </span>
        </span>
      </Link>

      <SystemStatusPanel />

      <section aria-labelledby="launcher-settings-title" className="space-y-4">
        <div>
          <h2 id="launcher-settings-title" className="text-2xl font-semibold">
            {t("launcherTitle")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("launcherBody")}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {mayUser(me.data, "STOCK_READ") && (
            <PreferenceToggle
              active={settings.stock}
              icon={PackageSearch}
              label={t("stockLabel")}
              description={t("stockDescription")}
              onToggle={() => toggle("stock")}
              toggleLabel={t("toggleLabel", { app: t("stockLabel") })}
            />
          )}
          {mayUser(me.data, "QR_MENUS_READ") && (
            <PreferenceToggle
              active={settings.qrMenus}
              icon={QrCode}
              label={t("qrMenusLabel")}
              description={t("qrMenusDescription")}
              onToggle={() => toggle("qrMenus")}
              toggleLabel={t("toggleLabel", { app: t("qrMenusLabel") })}
            />
          )}
          {mayUser(me.data, "BILLS_DISCOUNT") && (
            <PreferenceToggle
              active={settings.discounts}
              icon={Percent}
              label={t("discountsLabel")}
              description={t("discountsDescription")}
              onToggle={() => toggle("discounts")}
              toggleLabel={t("toggleLabel", { app: t("discountsLabel") })}
            />
          )}
          {mayUser(me.data, "RECEIPTS_READ") && (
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
          )}
          <PreferenceToggle
            active={settings.barcodeEnabled}
            icon={Barcode}
            label={t("barcodeLabel")}
            description={t("barcodeDescription")}
            onToggle={() => toggle("barcodeEnabled")}
            toggleLabel={t("toggleLabel", { app: t("barcodeLabel") })}
          />
          {mayUser(me.data, "TABLE_REQUESTS_READ") && (
            <PreferenceToggle
              active={settings.requestSound}
              icon={BellRing}
              label={t("requestSoundLabel")}
              description={t("requestSoundDescription")}
              onToggle={() => toggle("requestSound")}
              toggleLabel={t("toggleLabel", { app: t("requestSoundLabel") })}
            />
          )}
          {mayUser(me.data, "FISCAL_READ") && (
            <PreferenceToggle
              active={settings.fiscalDocuments}
              icon={FileText}
              label={t("fiscalDocumentsLabel")}
              description={t("fiscalDocumentsDescription")}
              comingSoon={t("comingSoon")}
              toggleLabel={t("toggleLabel", {
                app: t("fiscalDocumentsLabel"),
              })}
            />
          )}
        </div>
      </section>

      <section aria-labelledby="display-settings-title" className="space-y-4">
        <div>
          <h2 id="display-settings-title" className="text-2xl font-semibold">
            {t("displayTitle")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("displayBody")}
          </p>
        </div>
        <FullscreenToggle
          active={settings.fullscreenEnabled}
          onToggle={(next) => {
            const updated = { ...settings, fullscreenEnabled: next };
            saveLocalLauncherSettings(updated);
            setSettings(updated);
          }}
          toggleLabel={t("toggleLabel", { app: t("fullscreenLabel") })}
        />
        <InstallAppButton />
      </section>

      <section aria-labelledby="navbar-settings-title" className="space-y-4">
        <div>
          <h2 id="navbar-settings-title" className="text-2xl font-semibold">
            {t("navbarTitle")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("navbarBody")}
          </p>
        </div>
        <LauncherOptionList
          items={LAUNCHER_OPTIONS.filter(({ key }) => canUseApp(key))}
          selected={settings.navbarApps}
          list="navbarApps"
          t={t}
          onToggle={toggleApp}
          onMove={moveApp}
          onStep={moveAppByOffset}
        />
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() =>
            updateList("navbarApps", [
              ...DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps,
            ])
          }
        >
          {t("resetNavbar")}
        </Button>
      </section>

      <AreaSettings />

      <OrderApprovalSetting />

      <WorkSetting />

      <GuestOrderingSettings />

      <PushSetting />

      <GooglePasswordHint />

      <Button
        type="button"
        variant="destructive"
        className="min-h-12 self-start"
        onClick={() => setConfirmReset(true)}
      >
        <RotateCcw aria-hidden="true" />
        {t("resetAll")}
      </Button>

      <p className="text-sm text-muted-foreground">{t("authorityNote")}</p>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent closeLabel={t("resetCancel")}>
          <DialogHeader>
            <DialogTitle className="pr-10">{t("resetAllTitle")}</DialogTitle>
            <DialogDescription>{t("resetAllBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setConfirmReset(false)}
            >
              {t("resetCancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onClick={() => {
                setSettings(resetDeviceSettings());
                setConfirmReset(false);
              }}
            >
              {t("resetAllConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function LauncherOptionList({
  items,
  selected,
  list,
  t,
  onToggle,
  onMove,
  onStep,
}: {
  items: Array<{ key: LauncherApp; icon: LucideIcon }>;
  selected: LauncherApp[];
  list: "navbarApps";
  t: ReturnType<typeof useTranslations<"LocalSettings">>;
  onToggle: (list: "navbarApps", app: LauncherApp) => void;
  onMove: (list: "navbarApps", app: LauncherApp, target: LauncherApp) => void;
  onStep: (app: LauncherApp, offset: -1 | 1) => void;
}) {
  const { draggedKey, handleProps } = useDragReorder({
    onMove: (from, to) => onMove(list, from as LauncherApp, to as LauncherApp),
  });
  const ordered = [
    ...selected.filter((key) => items.some((item) => item.key === key)),
    ...items.map((item) => item.key).filter((key) => !selected.includes(key)),
  ];
  return (
    <div className="space-y-3">
      {ordered.map((key) => {
        const item = items.find((candidate) => candidate.key === key);
        if (!item) return null;
        const Icon = item.icon;
        const active = selected.includes(key);
        const pinned = key === "settings";
        const movable = active && !pinned;
        const content = (
          <>
            {movable && (
              <GripVertical
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground"
              />
            )}
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
              <Icon aria-hidden="true" className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">
                {t(`quickAccess.${key}.label`)}
              </span>
              <span className="block text-sm text-muted-foreground">
                {t(`quickAccess.${key}.description`)}
              </span>
            </span>
          </>
        );
        return (
          <div
            key={key}
            data-order-unit={movable ? key : undefined}
            className={cn(
              "flex min-h-20 items-center gap-3 bg-card p-3 shadow-sm",
              movable
                ? cn(reorderItemClassName, "border-primary/40")
                : "rounded-2xl border",
              draggedKey === key && draggedItemClassName,
            )}
          >
            {movable ? (
              <button
                type="button"
                aria-label={t("dragLabel", {
                  app: t(`quickAccess.${key}.label`),
                })}
                aria-keyshortcuts="ArrowUp ArrowDown"
                {...handleProps(key, (offset) => onStep(key, offset))}
                className="flex min-w-0 flex-1 cursor-grab touch-none items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
              >
                {content}
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {content}
              </div>
            )}
            <button
              type="button"
              aria-pressed={active}
              aria-label={t("toggleLabel", {
                app: t(`quickAccess.${key}.label`),
              })}
              onClick={() => onToggle(list, key)}
              disabled={pinned}
              className="grid size-11 shrink-0 place-items-center rounded-2xl border text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {active && <Check aria-hidden="true" className="size-5" />}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function PreferenceToggle({
  active,
  icon: Icon,
  label,
  description,
  onToggle,
  toggleLabel,
  comingSoon,
}: {
  active: boolean;
  icon: LucideIcon;
  label: string;
  description: string;
  onToggle?: () => void;
  toggleLabel: string;
  /** Announces a feature that cannot be switched on yet. */
  comingSoon?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={comingSoon ? `${toggleLabel}, ${comingSoon}` : toggleLabel}
      disabled={Boolean(comingSoon)}
      onClick={onToggle}
      className="flex min-h-32 items-start gap-4 rounded-3xl border bg-card p-5 text-left shadow-sm transition enabled:hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:border-dashed disabled:shadow-none"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-lg font-semibold">
          <span className="min-w-0">{label}</span>
          {comingSoon && (
            <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">
              {comingSoon}
            </span>
          )}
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
