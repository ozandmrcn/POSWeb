/*
 * POS OS launcher. The dashboard is a calm tablet-first home surface: apps
 * occupy the workspace, while status and notifications stay in a small rail.
 * It does not invent business data or keep a second quick-access navigation.
 */
"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  ArrowUpRight,
  BellRing,
  ChartNoAxesCombined,
  CreditCard,
  LayoutGrid,
  PackageSearch,
  QrCode,
  ReceiptText,
  Settings2,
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
import { SystemStatusPanel } from "@/features/health/components/system-status-panel";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  readLocalLauncherSettings,
  type LocalLauncherSettings,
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
    | "settings"
    | "requests";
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
    | "/settings"
    | "/requests";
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
    key: "requests",
    href: "/requests",
    icon: BellRing,
    tone: "bg-primary/15 text-primary",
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
  const [localSettings, setLocalSettings] = useState<LocalLauncherSettings>(
    DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  );

  useEffect(() => {
    const update = () => setNow(new Date());
    const frame = window.requestAnimationFrame(() =>
      setLocalSettings(readLocalLauncherSettings()),
    );
    const firstUpdate = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 30_000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(firstUpdate);
      window.clearInterval(timer);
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
  const userName =
    typeof me.data?.userName === "string" ? me.data.userName : null;
  const businessName =
    typeof me.data?.businessName === "string" ? me.data.businessName : null;
  const visibleApps = APP_DEFINITIONS.filter((app) => {
    if (app.key === "profile") return false;
    if (app.key === "staffWorkspace")
      return role === "CASHIER" || role === "WAITER";
    if (app.key === "stock")
      return (role === "OWNER" || role === "CASHIER") && localSettings.stock;
    if (app.key === "qrMenus")
      return (
        (role === "OWNER" || role === "CASHIER" || role === "WAITER") &&
        localSettings.qrMenus
      );
    if (app.key === "staff" || app.key === "subscription")
      return role === "OWNER";
    if (app.key === "reports") return role !== "WAITER";
    return true;
  });

  return (
    <main
      data-pos-os-home="true"
      className="min-h-full overflow-visible text-foreground"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[100rem] flex-col gap-2 px-3 py-3 sm:gap-5 sm:px-6 sm:py-6 lg:h-full lg:min-h-0 lg:gap-6 lg:px-10 lg:py-7">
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
          <div className="flex min-w-0 shrink-0 items-start gap-3">
            <div className="text-right">
              <time
                className="block font-heading text-2xl font-semibold tracking-tight sm:text-5xl"
                dateTime={now?.toISOString()}
              >
                {time}
              </time>
              <span className="block max-w-[12rem] truncate text-xs capitalize text-muted-foreground sm:max-w-none sm:text-sm">
                {date}
              </span>
            </div>
            <div className="hidden min-w-0 max-w-48 border-l border-border/70 pl-3 text-left sm:block">
              <p className="truncate text-sm font-semibold">
                {userName ?? t("unknownUser")}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {businessName ?? t("unknownBusiness")}
              </p>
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
              <LocaleSwitcher shortLabels />
              <ThemeSwitcher />
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 md:hidden">
            <SystemStatusPanel compact />
            <div className="flex items-center justify-end gap-2">
              <Link
                href="/signed-in"
                aria-label={t("sessionLink")}
                title={t("sessionLink")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:bg-accent"
              >
                <UserRound aria-hidden="true" className="size-5" />
              </Link>
              <LocaleSwitcher shortLabels />
              <ThemeSwitcher />
            </div>
          </div>
        </header>
        <div className="pos-os-scrollbar grid min-w-0 flex-1 gap-5 overflow-visible overscroll-contain md:min-h-0 md:overflow-y-auto lg:h-full lg:grid-cols-[minmax(0,1fr)_18rem] lg:overflow-hidden">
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
              className="grid grid-cols-2 auto-rows-max gap-3 md:hidden"
              aria-label={t("mobileLauncherLabel")}
            >
              {visibleApps.map((app, index) =>
                renderAppCard(app, index, true, t),
              )}
            </div>
            <div className="hidden min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid xl:grid-cols-4">
              {visibleApps.map((app, index) =>
                renderAppCard(app, index, false, t),
              )}
            </div>
          </section>
          <aside className="hidden min-w-0 gap-4 md:grid-cols-2 md:grid lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto">
            <SystemStatusPanel />
            <section
              aria-labelledby="notifications-title"
              className="min-w-0 rounded-3xl border bg-card/80 p-5 shadow-sm backdrop-blur"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
                    {t("notificationsEyebrow")}
                  </p>
                  <h2
                    id="notifications-title"
                    className="mt-1 text-xl font-semibold"
                  >
                    {t("notificationsTitle")}
                  </h2>
                </div>
                <BellRing aria-hidden="true" className="size-5 text-primary" />
              </div>
              <div className="mt-5 space-y-2">
                {(["one", "two", "three"] as const).map((item) => (
                  <div
                    key={item}
                    className="flex min-w-0 items-start gap-3 rounded-2xl bg-background/60 p-3"
                  >
                    <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {t(`notifications.${item}.title`)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(`notifications.${item}.body`)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function renderAppCard(
  app: AppDefinition,
  index: number,
  mobile: boolean,
  t: ReturnType<typeof useTranslations<"DashboardOS">>,
) {
  const Icon = app.icon;
  return (
    <Link
      key={`${app.key}-${mobile ? "mobile" : "desktop"}`}
      href={app.href}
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
          app.tone,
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
            {t(`apps.${app.key}.title`)}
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
          {t(`apps.${app.key}.description`)}
        </span>
      </span>
    </Link>
  );
}
