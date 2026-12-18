/*
 * POS OS launcher. This client island owns only browser/device context (clock
 * and navigator connectivity); server data must be added through feature hooks
 * when a dashboard contract exists. The layout is inspired by mobile Linux
 * launchers without copying their visual identity or artwork.
 */
"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  ArrowUpRight,
  ChartNoAxesCombined,
  CreditCard,
  GripVertical,
  LayoutGrid,
  PackageSearch,
  QrCode,
  ReceiptText,
  Settings2,
  SlidersHorizontal,
  Signal,
  SignalZero,
  UserRound,
  UsersRound,
  UtensilsCrossed,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { cn } from "@/lib/utils";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  readLocalLauncherSettings,
  saveLocalLauncherSettings,
  type LocalLauncherSettings,
  type QuickAccessApp,
} from "@/features/settings/local-settings";

type AppDefinition = {
  key:
    | "tables"
    | "bills"
    | "menu"
    | "reports"
    | "staff"
    | "staffWorkspace"
    | "stock"
    | "qrMenus"
    | "profile"
    | "subscription"
    | "settings";
  href:
    | "/tables"
    | "/bills"
    | "/menu"
    | "/reports"
    | "/staff"
    | "/staff-workspace"
    | "/stock"
    | "/qr-menus"
    | "/profile"
    | "/subscription"
    | "/settings";
  icon: LucideIcon;
  tone: string;
};

const APP_DEFINITIONS: AppDefinition[] = [
  {
    key: "tables",
    href: "/tables",
    icon: Armchair,
    tone: "bg-primary text-primary-foreground",
  },
  {
    key: "bills",
    href: "/bills",
    icon: ReceiptText,
    tone: "bg-accent text-accent-foreground",
  },
  {
    key: "menu",
    href: "/menu",
    icon: UtensilsCrossed,
    tone: "bg-secondary text-secondary-foreground",
  },
  {
    key: "reports",
    href: "/reports",
    icon: ChartNoAxesCombined,
    tone: "bg-primary/15 text-primary",
  },
  {
    key: "staff",
    href: "/staff",
    icon: UsersRound,
    tone: "bg-accent text-accent-foreground",
  },
  {
    key: "staffWorkspace",
    href: "/staff-workspace",
    icon: LayoutGrid,
    tone: "bg-primary/15 text-primary",
  },
  {
    key: "stock",
    href: "/stock",
    icon: PackageSearch,
    tone: "bg-accent text-accent-foreground",
  },
  {
    key: "qrMenus",
    href: "/qr-menus",
    icon: QrCode,
    tone: "bg-secondary text-secondary-foreground",
  },
  {
    key: "profile",
    href: "/profile",
    icon: UserRound,
    tone: "bg-secondary text-secondary-foreground",
  },
  {
    key: "subscription",
    href: "/subscription",
    icon: CreditCard,
    tone: "bg-primary/15 text-primary",
  },
  {
    key: "settings",
    href: "/settings",
    icon: Settings2,
    tone: "bg-primary/15 text-primary",
  },
];

export function PosOsHome() {
  const t = useTranslations("DashboardOS");
  const locale = useLocale();
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const [now, setNow] = useState<Date | null>(null);
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [localSettings, setLocalSettings] = useState<LocalLauncherSettings>(
    DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  );
  const [quickAccessApps, setQuickAccessApps] = useState<QuickAccessApp[]>(
    DEFAULT_LOCAL_LAUNCHER_SETTINGS.quickAccessApps,
  );
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);

  useEffect(() => {
    const update = () => setNow(new Date());
    const settingsFrame = window.requestAnimationFrame(() => {
      const next = readLocalLauncherSettings();
      setLocalSettings(next);
      setQuickAccessApps(next.quickAccessApps);
    });
    const firstUpdate = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 30_000);
    const onlineListener = () => setOnline(true);
    const offlineListener = () => setOnline(false);
    window.addEventListener("online", onlineListener);
    window.addEventListener("offline", offlineListener);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(firstUpdate);
      window.cancelAnimationFrame(settingsFrame);
      window.removeEventListener("online", onlineListener);
      window.removeEventListener("offline", offlineListener);
    };
  }, []);

  const time = now
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }).format(now)
    : "—:—";
  const date = now
    ? new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(now)
    : t("loadingTime");
  const role = me.data?.userRole;
  const canUseQuickAccess = (key: QuickAccessApp) => {
    if (key === "staff" || key === "subscription") return role === "OWNER";
    if (key === "staffWorkspace")
      return role === "CASHIER" || role === "WAITER";
    if (key === "stock" || key === "qrMenus")
      return role === "OWNER" || role === "CASHIER";
    if (key === "reports") return role !== "WAITER";
    return true;
  };
  const visibleApps = APP_DEFINITIONS.filter((app) => {
    if (app.key === "profile") return false;
    if (app.key === "staffWorkspace") {
      return role === "CASHIER" || role === "WAITER";
    }
    if (app.key === "stock" || app.key === "qrMenus") {
      return (role === "OWNER" || role === "CASHIER") && localSettings[app.key];
    }
    if (app.key === "staff" || app.key === "subscription") {
      return role === "OWNER";
    }
    if (app.key === "reports") return role !== "WAITER";
    return true;
  });
  const quickAccessCandidates = APP_DEFINITIONS.filter((app) =>
    canUseQuickAccess(app.key),
  );
  const allowedQuickAccessApps = quickAccessApps.filter((key) =>
    quickAccessCandidates.some((app) => app.key === key),
  );
  const recentKeys: AppDefinition["key"][] = allowedQuickAccessApps;

  function toggleQuickAccess(key: QuickAccessApp) {
    const nextApps = quickAccessApps.includes(key)
      ? quickAccessApps.filter((item) => item !== key)
      : [...quickAccessApps, key];
    const nextSettings = { ...localSettings, quickAccessApps: nextApps };
    saveLocalLauncherSettings(nextSettings);
    setLocalSettings(nextSettings);
    setQuickAccessApps(nextApps);
  }

  function moveQuickAccess(app: QuickAccessApp, target: QuickAccessApp) {
    const from = quickAccessApps.indexOf(app);
    const to = quickAccessApps.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;
    const nextApps = [...quickAccessApps];
    nextApps.splice(from, 1);
    nextApps.splice(to, 0, app);
    const nextSettings = { ...localSettings, quickAccessApps: nextApps };
    saveLocalLauncherSettings(nextSettings);
    setLocalSettings(nextSettings);
    setQuickAccessApps(nextApps);
  }

  function renderAppCard(
    { key, href, icon: Icon, tone }: AppDefinition,
    index: number,
    mobile = false,
  ) {
    return (
      <Link
        key={`${key}-${mobile ? "mobile" : "desktop"}`}
        href={href}
        className={cn(
          "pos-os-app-card group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-3xl border bg-card/80 shadow-sm backdrop-blur transition duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:p-4 lg:min-h-36 xl:min-h-40",
          mobile
            ? "min-h-28 items-center justify-center p-2 text-center"
            : "min-h-32 p-3 md:min-h-32",
        )}
        style={{ animationDelay: `${index * 45}ms` }}
      >
        <span
          className={cn(
            "grid size-10 place-items-center rounded-2xl shadow-sm transition duration-300 group-hover:scale-110 md:size-12 lg:size-14",
            mobile && "size-12",
            tone,
          )}
        >
          <Icon aria-hidden="true" className="size-5 md:size-6 lg:size-7" />
        </span>
        <span className={cn("min-w-0 md:mt-4", mobile ? "mt-2" : "mt-3")}>
          <span
            className={cn(
              "flex items-center justify-between gap-2",
              mobile && "justify-center",
            )}
          >
            <span className="truncate text-lg font-semibold sm:text-xl">
              {t(`apps.${key}.title`)}
            </span>
            <ArrowUpRight
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5",
                mobile && "hidden",
              )}
            />
          </span>
          <span className="mt-1 block line-clamp-2 text-sm leading-5 text-muted-foreground">
            {t(`apps.${key}.description`)}
          </span>
        </span>
      </Link>
    );
  }

  return (
    <main
      data-pos-os-home="true"
      className="h-full min-h-0 overflow-hidden text-foreground"
    >
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[100rem] flex-col gap-2 px-3 py-3 sm:gap-5 sm:px-6 sm:py-6 lg:gap-6 lg:px-10 lg:py-7">
        <header className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25 sm:size-12">
              <UtensilsCrossed
                aria-hidden="true"
                className="size-5 sm:size-6"
              />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-muted-foreground">
                {t("brandLabel")}
              </p>
              <h1 className="truncate font-heading text-xl font-semibold tracking-tight sm:text-3xl">
                {t("welcome")}
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 items-start gap-3">
            <div className="text-right">
              <time
                className="block font-heading text-2xl font-semibold tracking-tight sm:text-5xl"
                dateTime={now?.toISOString()}
              >
                {time}
              </time>
              <span className="block max-w-[12rem] truncate text-xs capitalize text-muted-foreground sm:text-sm sm:max-w-none">
                {date}
              </span>
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/signed-in"
                aria-label={t("sessionLink")}
                title={t("sessionLink")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:bg-accent"
              >
                <UserRound aria-hidden="true" className="size-5" />
              </Link>
              <LocaleSwitcher />
              <ThemeSwitcher />
            </div>
          </div>
          <div className="flex w-full items-center justify-between gap-2 md:hidden">
            <div className="flex min-w-0 items-center gap-2 rounded-2xl border bg-card/70 px-3 py-2 text-sm">
              <span
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  online ? "bg-status-free" : "bg-status-error",
                )}
              />
              <span className="truncate font-medium">
                {online ? t("systemReady") : t("systemOffline")}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/signed-in"
                aria-label={t("sessionLink")}
                title={t("sessionLink")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:bg-accent"
              >
                <UserRound aria-hidden="true" className="size-5" />
              </Link>
              <LocaleSwitcher />
              <ThemeSwitcher />
            </div>
          </div>
        </header>

        <div className="pos-os-scrollbar grid min-h-0 min-w-0 flex-1 gap-5 overflow-hidden overscroll-contain md:overflow-y-auto lg:grid-cols-[minmax(0,1fr)_18rem] lg:overflow-hidden">
          <section
            aria-labelledby="pos-apps-title"
            className="pos-os-scrollbar flex min-h-0 min-w-0 flex-col lg:overflow-y-auto"
          >
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
                  {t("launcherEyebrow")}
                </p>
                <h2
                  id="pos-apps-title"
                  className="mt-1 font-heading text-xl font-semibold sm:text-3xl"
                >
                  {t("launcherTitle")}
                </h2>
              </div>
              <span className="hidden items-center gap-2 rounded-full border bg-background/60 px-3 py-2 text-sm text-muted-foreground sm:inline-flex">
                <LayoutGrid aria-hidden="true" className="size-4" />
                {t("appCount", { count: visibleApps.length })}
              </span>
            </div>
            <div
              data-mobile-launcher="true"
              className="pos-os-scrollbar grid min-h-0 flex-1 grid-cols-2 auto-rows-max gap-3 overflow-y-auto overscroll-contain md:hidden"
              aria-label={t("mobileLauncherLabel")}
            >
              {visibleApps.map((app, index) => renderAppCard(app, index, true))}
            </div>
            <div className="hidden min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid xl:grid-cols-4">
              {visibleApps.map((app, index) => renderAppCard(app, index))}
            </div>
          </section>

          <aside className="pos-os-scrollbar hidden min-w-0 gap-4 md:grid-cols-2 md:grid lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto">
            <section
              aria-labelledby="system-status-title"
              className="rounded-3xl border bg-card/80 p-5 shadow-sm backdrop-blur"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
                    {t("systemEyebrow")}
                  </p>
                  <h2
                    id="system-status-title"
                    className="mt-1 text-xl font-semibold"
                  >
                    {t("systemTitle")}
                  </h2>
                </div>
                <span
                  className={cn(
                    "grid size-10 place-items-center rounded-2xl",
                    online
                      ? "bg-status-free/10 text-status-free"
                      : "bg-status-error/10 text-status-error",
                  )}
                >
                  {online ? (
                    <Signal aria-hidden="true" className="size-5" />
                  ) : (
                    <SignalZero aria-hidden="true" className="size-5" />
                  )}
                </span>
              </div>
              <div className="mt-6 flex items-center gap-3 rounded-2xl bg-accent/70 p-3">
                <span
                  className={cn(
                    "size-3 rounded-full",
                    online
                      ? "bg-status-free shadow-[0_0_0_0.25rem] shadow-status-free/15"
                      : "bg-status-error",
                  )}
                />
                <span className="text-base font-medium">
                  {online ? t("systemReady") : t("systemOffline")}
                </span>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-muted-foreground">
                    {t("connectionLabel")}
                  </dt>
                  <dd className="mt-1 font-medium">
                    {online ? t("connected") : t("offline")}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">
                    {t("modeLabel")}
                  </dt>
                  <dd className="mt-1 font-medium">{t("previewMode")}</dd>
                </div>
              </dl>
            </section>
            <section
              aria-labelledby="recent-title"
              className="min-w-0 rounded-3xl border bg-card/80 p-5 shadow-sm backdrop-blur"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="recent-title" className="text-xl font-semibold">
                  {t("quickAccessTitle")}
                </h2>
                <button
                  type="button"
                  onClick={() => setQuickAccessOpen(true)}
                  aria-haspopup="dialog"
                  aria-label={t("quickAccessButton")}
                  title={t("quickAccessButton")}
                  className="grid size-11 place-items-center rounded-2xl text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <SlidersHorizontal aria-hidden="true" className="size-5" />
                </button>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("recentBody")}
              </p>
              <div className="mt-5 space-y-2">
                {recentKeys.length === 0 && (
                  <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
                    {t("quickAccessEmpty")}
                  </p>
                )}
                {recentKeys.map((key) => {
                  const app = APP_DEFINITIONS.find((item) => item.key === key);
                  if (!app) return null;
                  const Icon = app.icon;
                  return (
                    <Link
                      key={key}
                      href={app.href}
                      className="touch-target flex min-w-0 items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-xl",
                          app.tone,
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0 truncate text-base font-medium">
                        {t(`apps.${key}.title`)}
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="ml-auto size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  );
                })}
              </div>
            </section>
          </aside>
        </div>
      </div>
      {quickAccessOpen && (
        <QuickAccessDialog
          apps={quickAccessCandidates}
          selected={quickAccessApps}
          onToggle={toggleQuickAccess}
          onMove={moveQuickAccess}
          onClose={() => setQuickAccessOpen(false)}
          t={t}
        />
      )}
    </main>
  );
}

function QuickAccessDialog({
  apps,
  selected,
  onToggle,
  onMove,
  onClose,
  t,
}: {
  apps: AppDefinition[];
  selected: QuickAccessApp[];
  onToggle: (key: QuickAccessApp) => void;
  onMove: (app: QuickAccessApp, target: QuickAccessApp) => void;
  onClose: () => void;
  t: ReturnType<typeof useTranslations<"DashboardOS">>;
}) {
  const [draggingKey, setDraggingKey] = useState<QuickAccessApp | null>(null);
  const [dragOverKey, setDragOverKey] = useState<QuickAccessApp | null>(null);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-access-dialog-title"
        className="w-full max-w-lg rounded-3xl border bg-card p-5 text-card-foreground shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              {t("quickAccessEyebrow")}
            </p>
            <h2
              id="quick-access-dialog-title"
              className="mt-2 text-2xl font-semibold"
            >
              {t("quickAccessTitle")}
            </h2>
            <p className="mt-1 text-base text-muted-foreground">
              {t("quickAccessBody")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target rounded-2xl border px-3 text-base font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t("close")}
          </button>
        </div>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {[
            ...selected
              .map((key) => apps.find((app) => app.key === key))
              .filter((app): app is AppDefinition => Boolean(app)),
            ...apps.filter((app) => !selected.includes(app.key)),
          ].map(({ key, icon: Icon }) => {
            const active = selected.includes(key);
            return (
              <div
                key={key}
                onDragEnter={() => setDragOverKey(key)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  const source = event.dataTransfer.getData(
                    "text/plain",
                  ) as QuickAccessApp;
                  if (source) onMove(source, key);
                  setDraggingKey(null);
                  setDragOverKey(null);
                }}
                onDragLeave={() => setDragOverKey(null)}
                className={cn(
                  "flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition-[transform,opacity,background-color,border-color] duration-200 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active && "border-primary bg-primary/10",
                  draggingKey === key && "scale-[0.98] opacity-50",
                  dragOverKey === key &&
                    "-translate-y-1 border-primary shadow-lg",
                )}
              >
                <button
                  type="button"
                  draggable={active}
                  aria-label={t("dragLabel", { app: t(`apps.${key}.title`) })}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", key);
                    event.dataTransfer.effectAllowed = "move";
                    setDraggingKey(key);
                  }}
                  onDragEnd={() => {
                    setDraggingKey(null);
                    setDragOverKey(null);
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <GripVertical aria-hidden="true" className="size-5" />
                </button>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggle(key)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-5 shrink-0 text-primary"
                  />
                  <span className="min-w-0 flex-1 truncate text-base font-medium">
                    {t(`apps.${key}.title`)}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {active ? t("selected") : t("add")}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-5 text-sm text-muted-foreground">
          {t("quickAccessLimit")}
        </p>
      </section>
    </div>
  );
}
