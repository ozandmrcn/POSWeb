/*
 * POS OS launcher. The dashboard is a calm tablet-first home surface: apps
 * occupy the workspace, while status and notifications stay in a small rail.
 * It does not invent business data or keep a second quick-access navigation.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  ArrowUpRight,
  BellRing,
  Building2,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  History,
  LayoutGrid,
  PackageSearch,
  QrCode,
  ReceiptText,
  Settings2,
  UserRound,
  ContactRound,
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
  dismissDashboardNotification,
  getDashboardNotifications,
  subscribeDashboardNotifications,
} from "@/features/requests/notifications";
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
    | "analytics"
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
    | "/analytics"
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
    icon: History,
    tone: "bg-primary/15 text-primary",
  },
  {
    key: "analytics",
    href: "/analytics",
    icon: ChartNoAxesCombined,
    tone: "bg-primary/15 text-primary",
  },
  {
    key: "staff",
    href: "/staff",
    icon: ContactRound,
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
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(0);
  const [dashboardNotifications, setDashboardNotifications] = useState(
    getDashboardNotifications,
  );
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    const frame = window.requestAnimationFrame(() =>
      setLocalSettings(readLocalLauncherSettings()),
    );
    const updatePageSize = () => {
      setPageSize(
        window.innerWidth < 640
          ? 4
          : window.innerWidth < 1024
            ? 6
            : window.innerWidth < 1280
              ? 8
              : 10,
      );
    };
    updatePageSize();
    window.addEventListener("resize", updatePageSize);
    const unsubscribe = subscribeDashboardNotifications(() => {
      setDashboardNotifications(getDashboardNotifications());
    });
    const firstUpdate = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 30_000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(firstUpdate);
      window.clearInterval(timer);
      window.removeEventListener("resize", updatePageSize);
      unsubscribe();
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
    if (app.key === "reports" || app.key === "analytics")
      return role !== "WAITER";
    return true;
  });
  const appPages = Array.from(
    { length: Math.ceil(visibleApps.length / pageSize) },
    (_, index) => visibleApps.slice(index * pageSize, (index + 1) * pageSize),
  );
  const pageCount = Math.max(appPages.length, 1);
  const notificationItems = dashboardNotifications.length
    ? dashboardNotifications.map((notification) => ({
        id: notification.id,
        title: t(`notifications.${notification.kind}.title`),
        body: t(`notifications.${notification.kind}.body`),
      }))
    : (["one", "two", "three"] as const).map((item) => ({
        id: item,
        title: t(`notifications.${item}.title`),
        body: t(`notifications.${item}.body`),
      }));

  const displayPage = Math.min(currentPage, pageCount - 1);

  function movePage(direction: -1 | 1) {
    setCurrentPage((page) =>
      Math.max(0, Math.min(page + direction, pageCount - 1)),
    );
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return;
    const delta = event.changedTouches[0]?.clientX ?? touchStartX.current;
    if (Math.abs(delta - touchStartX.current) > 48) {
      movePage(delta < touchStartX.current ? 1 : -1);
    }
    touchStartX.current = null;
  }

  return (
    <main
      data-pos-os-home="true"
      className="h-full overflow-hidden text-foreground"
    >
      <div className="mx-auto flex h-full w-full max-w-[100rem] flex-col gap-2 overflow-hidden px-3 py-3 sm:gap-5 sm:px-6 sm:py-6 lg:gap-6 lg:px-10 lg:py-7">
        <header className="flex flex-wrap items-start justify-between gap-2 sm:gap-4 lg:flex-nowrap">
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
          <div className="flex min-w-0 shrink-0 items-start gap-3 lg:flex-1 lg:justify-end">
            <div className="text-right">
              <time
                className="block w-[5ch] font-heading text-2xl font-semibold tabular-nums tracking-tight sm:text-5xl"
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
            <div className="hidden items-center gap-2 lg:flex">
              <SystemStatusPanel indicatorsOnly />
              <Link
                href="/signed-in"
                aria-label={t("sessionLink")}
                title={t("sessionLink")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:bg-accent"
              >
                <Building2 aria-hidden="true" className="size-5" />
              </Link>
              <LocaleSwitcher shortLabels />
              <ThemeSwitcher />
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 lg:hidden">
            <SystemStatusPanel indicatorsOnly />
            <div className="flex items-center justify-center gap-2">
              <Link
                href="/signed-in"
                aria-label={t("sessionLink")}
                title={t("sessionLink")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:bg-accent"
              >
                <Building2 aria-hidden="true" className="size-5" />
              </Link>
              <LocaleSwitcher shortLabels />
              <ThemeSwitcher />
            </div>
          </div>
        </header>
        <div className="grid min-w-0 flex-1 gap-5 overflow-hidden overscroll-contain lg:h-full lg:grid-cols-[minmax(0,1fr)_18rem]">
          <section
            aria-labelledby="pos-apps-title"
            className="flex min-h-0 min-w-0 flex-col overflow-hidden"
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
              className="md:hidden"
              aria-label={t("mobileLauncherLabel")}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <LauncherPager
                pages={appPages}
                currentPage={displayPage}
                mobile
                t={t}
                onPageChange={setCurrentPage}
              />
            </div>
            <div
              className="hidden md:block"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <LauncherPager
                pages={appPages}
                currentPage={displayPage}
                t={t}
                onPageChange={setCurrentPage}
              />
            </div>
            <div className="mt-8 md:hidden">
              <NotificationRail
                items={notificationItems}
                animated={dashboardNotifications.length > 0}
                title={t("notificationsTitle")}
                mobile
              />
            </div>
          </section>
          <aside className="hidden min-h-0 min-w-0 overflow-hidden md:block">
            <NotificationRail
              items={notificationItems}
              animated={dashboardNotifications.length > 0}
              title={t("notificationsTitle")}
            />
          </aside>
        </div>
      </div>
    </main>
  );
}

function NotificationRail({
  items,
  animated,
  title,
  mobile = false,
}: {
  items: { id: string; title: string; body: string }[];
  animated: boolean;
  title: string;
  mobile?: boolean;
}) {
  return (
    <section
      aria-labelledby="notifications-title"
      className={cn("min-w-0", mobile ? "" : "flex h-full min-h-0 flex-col")}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="notifications-title" className="text-xl font-semibold">
          {title}
        </h2>
        <BellRing aria-hidden="true" className="size-5 text-primary" />
      </div>
      <div
        className={cn(
          "mt-5 space-y-2",
          mobile
            ? "pos-os-scrollbar max-h-32 overflow-y-auto pb-3"
            : "pos-os-scrollbar min-h-0 flex-1 overflow-y-auto pr-1",
        )}
      >
        {items.map((item) => (
          <DashboardNotificationRow
            key={item.id}
            item={item}
            animated={animated}
            dismissible={animated}
          />
        ))}
      </div>
    </section>
  );
}

function DashboardNotificationRow({
  item,
  animated,
  dismissible,
}: {
  item: { id: string; title: string; body: string };
  animated: boolean;
  dismissible: boolean;
}) {
  const [offset, setOffset] = useState(0);
  const [isDismissing, setIsDismissing] = useState(false);
  const startX = useRef<number | null>(null);

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    if (!dismissible) return;
    startX.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchMove(event: React.TouchEvent<HTMLDivElement>) {
    if (startX.current === null) return;
    const delta = event.touches[0]?.clientX;
    if (delta === undefined || delta <= startX.current) return;
    setOffset(Math.min(delta - startX.current, 220));
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (startX.current === null) return;
    const delta = event.changedTouches[0]?.clientX ?? startX.current;
    const distance = delta - startX.current;
    startX.current = null;
    if (distance > 96) {
      setIsDismissing(true);
      setOffset(260);
      window.setTimeout(() => dismissDashboardNotification(item.id), 320);
      return;
    }
    setOffset(0);
  }

  return (
    <div
      role="status"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        transform: `translateX(${offset}px)`,
        opacity: isDismissing ? 0 : 1,
        maxHeight: isDismissing ? 0 : "12rem",
      }}
      className={cn(
        "flex min-w-0 touch-pan-y items-start gap-3 overflow-hidden rounded-2xl p-3 transition-[max-height,opacity,transform] duration-300 ease-out",
        item.id === "one"
          ? "bg-primary/10"
          : item.id === "two"
            ? "bg-accent/70"
            : "bg-secondary/70",
        animated && !isDismissing && "dashboard-notification-enter",
        isDismissing && "pointer-events-none",
      )}
    >
      <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{item.title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{item.body}</p>
      </div>
    </div>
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
        "pos-os-app-card group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-3xl border bg-card/80 backdrop-blur transition duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:p-3 lg:min-h-32 xl:min-h-32",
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
          <span className="truncate text-base font-semibold sm:text-lg">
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
        <span className="mt-1 block line-clamp-2 text-xs leading-4 text-muted-foreground sm:text-sm sm:leading-5">
          {t(`apps.${app.key}.description`)}
        </span>
      </span>
    </Link>
  );
}

function LauncherPager({
  pages,
  currentPage,
  mobile = false,
  t,
  onPageChange,
}: {
  pages: AppDefinition[][];
  currentPage: number;
  mobile?: boolean;
  t: ReturnType<typeof useTranslations<"DashboardOS">>;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="min-w-0">
      <div className="overflow-hidden">
        <div
          className="flex min-w-0 transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${currentPage * 100}%)` }}
        >
          {pages.map((page, pageIndex) => (
            <div
              key={`launcher-page-${pageIndex}`}
              className={cn(
                "grid w-full shrink-0 grid-cols-2 auto-rows-max gap-3",
                !mobile &&
                  "sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5",
              )}
              aria-hidden={pageIndex !== currentPage}
            >
              {page.map((app, index) =>
                renderAppCard(app, index + pageIndex * 10, mobile, t),
              )}
            </div>
          ))}
        </div>
      </div>
      {pages.length > 1 && (
        <div
          className="mt-3 flex items-center justify-center gap-2"
          aria-label={t("launcherPagesLabel")}
        >
          <button
            type="button"
            aria-label={t("launcherPreviousPage")}
            disabled={currentPage === 0}
            onClick={() => onPageChange(Math.max(currentPage - 1, 0))}
            className="hidden min-h-11 min-w-11 place-items-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition hover:bg-accent disabled:pointer-events-none disabled:opacity-30 lg:grid"
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          {pages.map((_, pageIndex) => (
            <button
              key={`launcher-page-dot-${pageIndex}`}
              type="button"
              aria-label={t("launcherPageLabel", { page: pageIndex + 1 })}
              aria-current={pageIndex === currentPage ? "page" : undefined}
              onClick={() => onPageChange(pageIndex)}
              className={cn(
                "grid min-h-11 min-w-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden",
              )}
            >
              <span
                className={cn(
                  "block rounded-full transition-all",
                  pageIndex === currentPage
                    ? "size-2.5 bg-primary"
                    : "size-2 bg-muted-foreground/40",
                )}
              />
            </button>
          ))}
          <button
            type="button"
            aria-label={t("launcherNextPage")}
            disabled={currentPage === pages.length - 1}
            onClick={() =>
              onPageChange(Math.min(currentPage + 1, pages.length - 1))
            }
            className="hidden min-h-11 min-w-11 place-items-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition hover:bg-accent disabled:pointer-events-none disabled:opacity-30 lg:grid"
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
