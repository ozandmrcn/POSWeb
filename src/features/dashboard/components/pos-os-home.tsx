/*
 * POS OS launcher. This client island owns only browser/device context (clock
 * and navigator connectivity); server data must be added through feature hooks
 * when a dashboard contract exists. The layout is inspired by mobile Linux
 * launchers without copying their visual identity or artwork.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  ArrowUpRight,
  ChartNoAxesCombined,
  CreditCard,
  LayoutGrid,
  ReceiptText,
  Settings2,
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

type AppDefinition = {
  key:
    | "tables"
    | "bills"
    | "menu"
    | "reports"
    | "staff"
    | "profile"
    | "subscription";
  href:
    | "/tables"
    | "/bills"
    | "/menu"
    | "/reports"
    | "/staff"
    | "/profile"
    | "/subscription";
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
];

const DOCK_KEYS: AppDefinition["key"][] = [
  "tables",
  "bills",
  "menu",
  "reports",
];

export function PosOsHome() {
  const t = useTranslations("DashboardOS");
  const locale = useLocale();
  const [now, setNow] = useState<Date | null>(null);
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [launcherPage, setLauncherPage] = useState(0);
  const mobileLauncherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    const firstUpdate = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 30_000);
    const onlineListener = () => setOnline(true);
    const offlineListener = () => setOnline(false);
    window.addEventListener("online", onlineListener);
    window.addEventListener("offline", offlineListener);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(firstUpdate);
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
  const visibleApps = APP_DEFINITIONS.filter((app) => app.key !== "profile");
  const mobileAppPages = Array.from(
    { length: Math.ceil(visibleApps.length / 4) },
    (_, pageIndex) => visibleApps.slice(pageIndex * 4, pageIndex * 4 + 4),
  );

  function handleMobileLauncherScroll() {
    const launcher = mobileLauncherRef.current;
    if (!launcher) return;
    setLauncherPage(Math.round(launcher.scrollLeft / launcher.clientWidth));
  }

  function goToMobileLauncherPage(pageIndex: number) {
    mobileLauncherRef.current?.scrollTo({
      left: pageIndex * (mobileLauncherRef.current.clientWidth || 0),
      behavior: "smooth",
    });
    setLauncherPage(pageIndex);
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
      className="pos-os-wallpaper h-full min-h-0 overflow-hidden text-foreground"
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
              ref={mobileLauncherRef}
              data-mobile-launcher="true"
              onScroll={handleMobileLauncherScroll}
              className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
              aria-label={t("mobileLauncherLabel")}
            >
              {mobileAppPages.map((apps, pageIndex) => (
                <div
                  key={pageIndex}
                  className="grid h-full min-w-full shrink-0 snap-center grid-cols-2 grid-rows-2 gap-3 px-0.5"
                >
                  {apps.map((app, index) =>
                    renderAppCard(app, pageIndex * 4 + index, true),
                  )}
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-center gap-2 md:hidden">
              {mobileAppPages.map((_, pageIndex) => (
                <button
                  key={pageIndex}
                  type="button"
                  aria-label={t("mobileLauncherPage", {
                    page: pageIndex + 1,
                  })}
                  aria-current={launcherPage === pageIndex ? "page" : undefined}
                  onClick={() => goToMobileLauncherPage(pageIndex)}
                  className={cn(
                    "min-h-11 min-w-11 rounded-full p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    launcherPage === pageIndex ? "bg-primary" : "bg-muted",
                  )}
                >
                  <span className="sr-only">
                    {t("mobileLauncherPage", { page: pageIndex + 1 })}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block size-2 rounded-full",
                      launcherPage === pageIndex
                        ? "bg-primary-foreground"
                        : "bg-muted-foreground",
                    )}
                  />
                </button>
              ))}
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
                  {t("recentTitle")}
                </h2>
                <Settings2
                  aria-hidden="true"
                  className="size-5 text-muted-foreground"
                />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("recentBody")}
              </p>
              <div className="mt-5 space-y-2">
                {DOCK_KEYS.map((key) => {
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

        <nav
          aria-label={t("dockLabel")}
          data-os-dock="true"
          className="pos-os-dock mx-auto flex w-full max-w-xl items-center justify-between gap-1 rounded-3xl border bg-card/85 p-1 shadow-xl shadow-primary/10 backdrop-blur sm:justify-center sm:gap-3 sm:p-2"
        >
          <Link
            href="/dashboard"
            aria-current="page"
            className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <LayoutGrid aria-hidden="true" className="size-5" />
            <span className="sr-only">{t("homeLabel")}</span>
          </Link>
          {DOCK_KEYS.map((key) => {
            const app = APP_DEFINITIONS.find((item) => item.key === key);
            if (!app) return null;
            const Icon = app.icon;
            return (
              <Link
                key={key}
                href={app.href}
                aria-label={t(`apps.${key}.title`)}
                className="grid size-12 shrink-0 place-items-center rounded-2xl text-foreground transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Icon aria-hidden="true" className="size-5" />
              </Link>
            );
          })}
          <Link
            href="/profile"
            aria-label={t("apps.profile.title")}
            className="grid size-12 shrink-0 place-items-center rounded-2xl text-foreground transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <UserRound aria-hidden="true" className="size-5" />
          </Link>
        </nav>
      </div>
    </main>
  );
}
