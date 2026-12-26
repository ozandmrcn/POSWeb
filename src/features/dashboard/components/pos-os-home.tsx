/*
 * POS OS launcher. The dashboard is a calm tablet-first home surface: apps
 * occupy the workspace, while status and notifications stay in a small rail.
 * It does not invent business data or keep a second quick-access navigation.
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  ListOrdered,
  PackageSearch,
  Printer,
  QrCode,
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
import { mayUser } from "@/features/permissions/may-user";
import { useSessionState } from "@/lib/session/use-session-state";
import { SystemStatusPanel } from "@/features/health/components/system-status-panel";
import { PrinterStatusIndicator } from "@/features/printing/components/printer-status-indicator";
import { describeNotification } from "@/features/notifications/describe";
import { useDismissNotification } from "@/features/notifications/hooks/use-dismiss-notification";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import { useReadNotifications } from "@/features/notifications/hooks/use-read-notifications";
import { NotificationRow } from "@/features/requests/components/notification-row";
import { WorkCard } from "@/features/work/components/work-card";
import { usePageSwipe } from "@/features/dashboard/use-page-swipe";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  readLocalLauncherSettings,
  type LocalLauncherSettings,
} from "@/features/settings/local-settings";
import {
  CARD_HEIGHT_REM,
  CARD_WIDTH_REM,
  getLauncherLayout,
  type LauncherArea,
  type LauncherLayout,
} from "@/features/dashboard/launcher-layout";

type AppDefinition = {
  key:
    | "tables"
    | "orders"
    | "menu"
    | "reports"
    | "analytics"
    | "staff"
    | "stock"
    | "qrMenus"
    | "profile"
    | "subscription"
    | "settings"
    | "printers"
    | "requests";
  href:
    | "/tables"
    | "/orders"
    | "/menu"
    | "/reports"
    | "/analytics"
    | "/staff"
    | "/stock"
    | "/qr-menus"
    | "/printers"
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
    key: "orders",
    href: "/orders",
    icon: ListOrdered,
    tone: "bg-primary/15 text-primary",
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
    key: "printers",
    href: "/printers",
    icon: Printer,
    tone: "bg-primary/15 text-primary",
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
  const [launcherArea, setLauncherArea] = useState<LauncherArea>({
    windowWidth: 1280,
    width: 892,
    height: 480,
    rem: 16,
  });
  const launcherAreaRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const activeBusinessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const notifications = useNotifications({
    businessId: activeBusinessId,
    enabled: sessionState.status === "signed-in",
  });
  const readNotifications = useReadNotifications({
    businessId: activeBusinessId,
  });
  const dismissNotification = useDismissNotification({
    businessId: activeBusinessId,
  });
  /* A refused dismiss brings the card back: its key changes with the count. */
  const [failedDismissals, setFailedDismissals] = useState<
    Record<string, number>
  >({});
  const records = notifications.data?.data ?? [];
  const tables = useListTables({
    businessId: activeBusinessId,
    enabled:
      records.some((record) => record.tableId) &&
      mayUser(me.data, "TABLES_READ"),
    limit: "all",
  });
  const tableNames = new Map(
    (tables.data?.data ?? []).map((table) => [table.id, table.name]),
  );
  const tNotice = useTranslations("Notifications");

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

  // The area's size comes from the window, never from the cards inside it, so
  // changing the cards cannot trigger another measurement.
  useLayoutEffect(() => {
    const area = launcherAreaRef.current;
    if (!area) return;
    const measure = () => {
      const next: LauncherArea = {
        windowWidth: window.innerWidth,
        width: area.clientWidth,
        height: area.clientHeight,
        rem:
          parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
      };
      setLauncherArea((current) =>
        current.windowWidth === next.windowWidth &&
        current.width === next.width &&
        current.height === next.height &&
        current.rem === next.rem
          ? current
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    // Below `md` the area is hidden and its size stops changing.
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // English clocks add "PM". It is drawn smaller, next to the digits, so the
  // clock stays on one line and the header has the same height in every locale.
  const timeParts = now
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }).formatToParts(now)
    : null;
  const time = timeParts
    ? timeParts
        .filter((part) => part.type !== "dayPeriod")
        .map((part) => part.value)
        .join("")
        .trim()
    : "—:—";
  const dayPeriod = timeParts?.find((part) => part.type === "dayPeriod")?.value;
  const date = now
    ? new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(now)
    : t("loadingTime");
  // Phones share this row with the title, so they get the abbreviated date.
  const shortDate = now
    ? new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(now)
    : t("loadingTime");
  const role = me.data?.userRole;
  const userName =
    typeof me.data?.userName === "string" ? me.data.userName : null;
  const businessName =
    typeof me.data?.businessName === "string" ? me.data.businessName : null;
  const visibleApps = APP_DEFINITIONS.filter((app) => {
    if (app.key === "profile") return false;
    if (app.key === "tables") return mayUser(me.data, "TABLES_READ");
    if (app.key === "orders") return mayUser(me.data, "ORDERS_READ");
    if (app.key === "menu") return mayUser(me.data, "CATALOG_READ");
    if (app.key === "stock")
      return mayUser(me.data, "STOCK_READ") && localSettings.stock;
    if (app.key === "qrMenus")
      return mayUser(me.data, "QR_MENUS_READ") && localSettings.qrMenus;
    if (app.key === "requests") return mayUser(me.data, "TABLE_REQUESTS_READ");
    if (app.key === "staff" || app.key === "subscription")
      return role === "OWNER";
    if (app.key === "reports" || app.key === "analytics")
      return mayUser(me.data, "REPORTS_READ");
    return true;
  });
  const layout = getLauncherLayout(launcherArea, visibleApps.length);
  const { pageSize } = layout;
  const appPages = Array.from(
    { length: Math.ceil(visibleApps.length / pageSize) },
    (_, index) => visibleApps.slice(index * pageSize, (index + 1) * pageSize),
  );
  const pageCount = Math.max(appPages.length, 1);
  const notificationItems = records.map((record) => ({
    id: record.id,
    key: `${record.id}:${failedDismissals[record.id] ?? 0}`,
    unread: !record.readAt,
    ...describeNotification(
      record,
      tNotice,
      record.tableId ? (tableNames.get(record.tableId) ?? null) : null,
    ),
  }));
  const railActions = {
    onDismiss: (id: string) =>
      dismissNotification.mutate(id, {
        onError: () =>
          setFailedDismissals((current) => ({
            ...current,
            [id]: (current[id] ?? 0) + 1,
          })),
      }),
    onOpen: (id: string) => readNotifications.mutate({ ids: [id] }),
    onReadAll: notifications.data?.unreadCount
      ? () => readNotifications.mutate({ all: true })
      : undefined,
    onMore: notifications.hasNextPage
      ? () => void notifications.fetchNextPage()
      : undefined,
    readAllLabel: tNotice("readAll"),
    moreLabel: tNotice("loadMore"),
    sendLabel: mayUser(me.data, "NOTIFICATIONS_SEND") ? tNotice("send") : null,
    errorText: notifications.isError
      ? tNotice("error")
      : dismissNotification.isError
        ? tNotice("dismissError")
        : null,
  };

  const displayPage = Math.min(currentPage, pageCount - 1);

  return (
    <main
      data-pos-os-home="true"
      // Phones scroll the whole page inside the shell; from md the launcher
      // fills the fixed workspace and scales its cards to fit.
      className="min-h-full text-foreground md:h-full md:overflow-hidden"
    >
      <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-4 px-3 py-3 sm:gap-5 sm:px-6 sm:py-6 md:h-full md:gap-4 md:overflow-hidden md:py-5 lg:px-10 lg:py-4">
        <header className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 lg:flex-nowrap">
          <div className="flex min-w-0 flex-1 items-center gap-3 lg:flex-initial">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25 sm:size-12">
              <UtensilsCrossed
                aria-hidden="true"
                className="size-5 sm:size-6"
              />
            </span>
            <div className="min-w-0">
              <p className="hidden truncate text-sm font-medium text-muted-foreground sm:block">
                {t("brandLabel")}
              </p>
              <h1 className="truncate font-heading text-lg font-semibold tracking-tight sm:text-3xl lg:text-2xl xl:text-3xl">
                {t("welcome")}
              </h1>
            </div>
          </div>
          <div className="flex min-w-0 shrink-0 items-start gap-3 lg:flex-1 lg:justify-end">
            <div className="text-right">
              <time
                className="block font-heading text-2xl font-semibold whitespace-nowrap tabular-nums tracking-tight sm:text-5xl lg:text-4xl xl:text-5xl"
                dateTime={now?.toISOString()}
              >
                {time}
                {dayPeriod && (
                  <span className="ml-1 text-sm tracking-normal sm:text-xl">
                    {dayPeriod}
                  </span>
                )}
              </time>
              <span className="block text-xs whitespace-nowrap capitalize text-muted-foreground sm:hidden">
                {shortDate}
              </span>
              <span className="hidden text-sm whitespace-nowrap capitalize text-muted-foreground sm:block">
                {date}
              </span>
            </div>
            <div className="hidden min-w-0 max-w-48 border-l border-border/70 pl-3 text-left sm:block lg:hidden xl:block">
              <p className="truncate text-sm font-semibold">
                {userName ?? t("unknownUser")}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {businessName ?? t("unknownBusiness")}
              </p>
            </div>
            <div className="hidden items-center gap-2 lg:flex">
              <SystemStatusPanel indicatorsOnly />
              <PrinterStatusIndicator />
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
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:hidden">
            <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start sm:gap-4">
              <SystemStatusPanel indicatorsOnly />
              <PrinterStatusIndicator />
            </div>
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
        <WorkCard />
        <div className="grid grid-cols-1 min-w-0 flex-1 gap-5 md:min-h-0 md:overflow-hidden md:overscroll-contain lg:h-full lg:grid-cols-[minmax(0,1fr)_18rem] md:max-lg:grid-rows-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
          <section
            aria-labelledby="pos-apps-title"
            className="flex min-w-0 flex-col md:min-h-0 md:overflow-hidden"
          >
            <div className="mb-3 flex items-end justify-between gap-3">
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
            >
              <LauncherPager
                pages={appPages}
                currentPage={displayPage}
                t={t}
                onPageChange={setCurrentPage}
              />
            </div>
            <div
              ref={launcherAreaRef}
              data-launcher-area="true"
              className="hidden min-h-0 flex-1 md:block"
            >
              <LauncherPager
                pages={appPages}
                currentPage={displayPage}
                layout={layout}
                t={t}
                onPageChange={setCurrentPage}
              />
            </div>
            <div className="mt-4 md:hidden">
              <NotificationRail
                items={notificationItems}
                title={t("notificationsTitle")}
                dismissLabel={t("notifications.dismiss")}
                {...railActions}
                emptyLabel={t("notifications.empty")}
                mobile
              />
            </div>
          </section>
          <aside className="hidden min-h-0 min-w-0 overflow-hidden md:block">
            <NotificationRail
              items={notificationItems}
              title={t("notificationsTitle")}
              dismissLabel={t("notifications.dismiss")}
              {...railActions}
              emptyLabel={t("notifications.empty")}
            />
          </aside>
        </div>
      </div>
    </main>
  );
}

function NotificationRail({
  items,
  title,
  dismissLabel,
  emptyLabel,
  mobile = false,
  onDismiss,
  onOpen,
  onReadAll,
  onMore,
  readAllLabel,
  moreLabel,
  errorText,
  sendLabel,
}: {
  items: {
    id: string;
    key: string;
    title: string;
    body: string;
    href?: string;
    unread: boolean;
  }[];
  title: string;
  dismissLabel: string;
  emptyLabel: string;
  mobile?: boolean;
  onDismiss: (id: string) => void;
  onOpen: (id: string) => void;
  onReadAll?: () => void;
  onMore?: () => void;
  readAllLabel: string;
  moreLabel: string;
  errorText: string | null;
  sendLabel: string | null;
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
        {onReadAll ? (
          <button
            type="button"
            onClick={onReadAll}
            className="min-h-11 rounded-xl px-3 text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            {readAllLabel}
          </button>
        ) : (
          <BellRing aria-hidden="true" className="size-5 text-primary" />
        )}
      </div>
      {sendLabel && (
        <Link
          href="/messages"
          className="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring"
        >
          {sendLabel}
        </Link>
      )}
      {errorText && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {errorText}
        </p>
      )}
      <div
        className={cn(
          "mt-3 space-y-2",
          !mobile && "pos-os-scrollbar min-h-0 flex-1 overflow-y-auto pr-1",
        )}
      >
        {items.length === 0 && (
          <p
            role="status"
            className="rounded-2xl border border-dashed p-4 text-base text-muted-foreground"
          >
            {emptyLabel}
          </p>
        )}
        {items.map((item) => (
          <NotificationRow
            key={item.key}
            item={item}
            animated
            dismissible
            dismissLabel={dismissLabel}
            onDismiss={onDismiss}
            onOpen={onOpen}
          />
        ))}
        {onMore && (
          <button
            type="button"
            onClick={onMore}
            className="min-h-11 w-full rounded-2xl border text-base font-medium focus-visible:outline-2 focus-visible:outline-ring"
          >
            {moreLabel}
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * With a `layout`, everything inside the card is sized in `em`, so its font size
 * scales the icon, texts and spacing together and the proportions never change.
 */
function renderAppCard(
  app: AppDefinition,
  index: number,
  layout: LauncherLayout | undefined,
  t: ReturnType<typeof useTranslations<"DashboardOS">>,
) {
  const Icon = app.icon;
  const mobile = !layout;
  return (
    <Link
      key={`${app.key}-${mobile ? "mobile" : "desktop"}`}
      href={app.href}
      className={cn(
        "pos-os-app-card group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card/80 backdrop-blur transition duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        mobile
          ? "min-h-28 items-center justify-center p-2 text-center"
          : "justify-between p-[0.75em]",
      )}
      style={{
        animationDelay: `${index * 45}ms`,
        ...(layout && {
          fontSize: `${layout.scale}rem`,
          height: `${CARD_HEIGHT_REM}em`,
        }),
      }}
    >
      <span
        className={cn(
          "grid shrink-0 place-items-center shadow-sm transition duration-300 group-hover:scale-110",
          mobile ? "size-12 rounded-2xl" : "size-[3.25em] rounded-[1em]",
          app.tone,
        )}
      >
        <Icon
          aria-hidden="true"
          className={mobile ? "size-5" : "size-[1.625em]"}
        />
      </span>
      <span className={cn("min-w-0", mobile && "mt-2")}>
        <span
          className={cn(
            "flex items-center justify-between gap-2",
            mobile && "justify-center",
          )}
        >
          <span
            className={cn(
              "truncate font-semibold",
              mobile ? "text-base sm:text-lg" : "text-[1.125em] leading-normal",
            )}
          >
            {t(`apps.${app.key}.title`)}
          </span>
          <ArrowUpRight
            aria-hidden="true"
            className={cn(
              "size-[1em] shrink-0 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5",
              mobile && "hidden",
            )}
          />
        </span>
        <span
          className={cn(
            "line-clamp-2 text-muted-foreground",
            mobile
              ? "mt-1 text-xs leading-4 sm:text-sm sm:leading-5"
              : "mt-[0.25em] text-[0.875em] leading-[1.4]",
          )}
        >
          {t(`apps.${app.key}.description`)}
        </span>
      </span>
    </Link>
  );
}

function LauncherPager({
  pages,
  currentPage,
  layout,
  t,
  onPageChange,
}: {
  pages: AppDefinition[][];
  currentPage: number;
  /** Card size and columns from `md`; the phone launcher has fixed cards. */
  layout?: LauncherLayout;
  t: ReturnType<typeof useTranslations<"DashboardOS">>;
  onPageChange: (page: number) => void;
}) {
  const swipe = usePageSwipe({
    page: currentPage,
    pageCount: pages.length,
    onPageChange,
  });
  return (
    <div className="min-w-0">
      {/* Sideways drags turn pages; vertical ones still scroll the phone. */}
      <div className="touch-pan-y overflow-hidden" {...swipe.handlers}>
        <div
          className={cn(
            "flex min-w-0 select-none",
            // While held the pages stick to the finger; then they glide.
            !swipe.dragging &&
              "transition-transform duration-300 ease-out motion-reduce:transition-none",
          )}
          style={{
            transform: `translateX(calc(${-currentPage * 100}% + ${swipe.offset}px))`,
          }}
        >
          {pages.map((page, pageIndex) => (
            <div
              key={`launcher-page-${pageIndex}`}
              className={cn(
                "grid w-full shrink-0 grid-cols-2 auto-rows-max gap-3",
                layout && "justify-start gap-4",
              )}
              style={
                layout && {
                  gridTemplateColumns: `repeat(${layout.columns}, ${CARD_WIDTH_REM * layout.scale}rem)`,
                }
              }
              aria-hidden={pageIndex !== currentPage}
            >
              {page.map((app, index) =>
                renderAppCard(app, index + pageIndex * 10, layout, t),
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
