/*
 * POS app shell (item 1.2, unified OS dock). Client component because active-link
 * state comes from the current pathname; pages still server-render through it.
 * Navigation uses one persistent bottom OS dock across every authenticated
 * route and every viewport, with no left global sidebar. It has two shapes: a
 * square, edge-to-edge bar on phones (and wherever the apps do not fit), and a
 * rounded floating dock from the first breakpoint with room for every app.
 * Links keep >= 44x44 px touch targets; on the narrowest phones the bar scrolls
 * inside itself, never the page.
 */
"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  ChartNoAxesCombined,
  LayoutGrid,
  UserRound,
  UtensilsCrossed,
  PackageSearch,
  QrCode,
  Settings2,
  UserRound as StaffWorkspaceIcon,
  CreditCard,
  BellRing,
  TestTube2,
  ContactRound,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  LOCAL_SETTINGS_EVENT,
  readLocalLauncherSettings,
  type LocalLauncherSettings,
  type NavbarApp,
} from "@/features/settings/local-settings";
import { useTableRequestUnread } from "@/features/requests/hooks/use-table-request-unread";
import { pushDemoNotification } from "@/features/requests/notifications";

type NavItem = {
  key:
    | "dashboard"
    | "tables"
    | "menu"
    | "reports"
    | "profile"
    | "requests"
    | "notificationTest"
    | NavbarApp;
  href: string;
  icon: LucideIcon;
};

const DOCK_ITEMS: NavItem[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutGrid },
  { key: "tables", href: "/tables", icon: Armchair },
  { key: "menu", href: "/menu", icon: UtensilsCrossed },
  { key: "reports", href: "/analytics", icon: ChartNoAxesCombined },
  { key: "profile", href: "/profile", icon: UserRound },
];

const NAVBAR_APP_ITEMS: NavItem[] = [
  ...DOCK_ITEMS.filter((item) => item.key !== "dashboard"),
  { key: "staff", href: "/staff", icon: ContactRound },
  { key: "staffWorkspace", href: "/staff-workspace", icon: StaffWorkspaceIcon },
  { key: "stock", href: "/stock", icon: PackageSearch },
  { key: "qrMenus", href: "/qr-menus", icon: QrCode },
  { key: "requests", href: "/requests", icon: BellRing },
  { key: "subscription", href: "/subscription", icon: CreditCard },
  { key: "settings", href: "/settings", icon: Settings2 },
];

const DEV_NOTIFICATION_ITEM: NavItem = {
  key: "notificationTest",
  href: "#notification-test",
  icon: TestTube2,
};

/*
 * The base classes in the markup draw the square bar; these add the floating
 * dock on top. The class names are written out per breakpoint because Tailwind
 * only generates classes it can read literally. CSS decides instead of a
 * measurement in JavaScript, so the dock never changes shape after first paint.
 *
 * The square bar takes its own row below the workspace. The floating dock lies
 * over the workspace instead, so the page stays visible on both sides of it and
 * no empty strip cuts the content off. `workspace` reserves the frame's height
 * (86 px) as padding: the last item can scroll clear of the dock, and full-height
 * and `sticky bottom-0` content ends above it. The frame ignores the pointer, so
 * whatever is beside the dock can still be clicked.
 */
const FLOATING_DOCK = {
  sm: {
    workspace: "sm:pb-21.5 sm:scroll-pb-21.5",
    frame:
      "sm:pointer-events-none sm:absolute sm:inset-x-0 sm:bottom-0 sm:z-40 sm:px-4 sm:pt-2 sm:pb-3",
    nav: "sm:mx-auto sm:w-fit sm:gap-3 sm:overflow-visible sm:rounded-3xl sm:border sm:bg-card/85 sm:p-2 sm:shadow-xl sm:shadow-primary/10",
    link: "sm:size-12 sm:flex-none sm:rounded-2xl sm:focus-visible:outline-offset-2 sm:focus-visible:outline-ring",
    badge: "sm:top-0 sm:right-0 sm:translate-x-1/3 sm:-translate-y-1/3",
  },
  md: {
    workspace: "md:pb-21.5 md:scroll-pb-21.5",
    frame:
      "md:pointer-events-none md:absolute md:inset-x-0 md:bottom-0 md:z-40 md:px-4 md:pt-2 md:pb-3",
    nav: "md:mx-auto md:w-fit md:gap-3 md:overflow-visible md:rounded-3xl md:border md:bg-card/85 md:p-2 md:shadow-xl md:shadow-primary/10",
    link: "md:size-12 md:flex-none md:rounded-2xl md:focus-visible:outline-offset-2 md:focus-visible:outline-ring",
    badge: "md:top-0 md:right-0 md:translate-x-1/3 md:-translate-y-1/3",
  },
  lg: {
    workspace: "lg:pb-21.5 lg:scroll-pb-21.5",
    frame:
      "lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:z-40 lg:px-4 lg:pt-2 lg:pb-3",
    nav: "lg:mx-auto lg:w-fit lg:gap-3 lg:overflow-visible lg:rounded-3xl lg:border lg:bg-card/85 lg:p-2 lg:shadow-xl lg:shadow-primary/10",
    link: "lg:size-12 lg:flex-none lg:rounded-2xl lg:focus-visible:outline-offset-2 lg:focus-visible:outline-ring",
    badge: "lg:top-0 lg:right-0 lg:translate-x-1/3 lg:-translate-y-1/3",
  },
} as const;

/**
 * First breakpoint where a floating dock with this many links fits. A link
 * takes 48 px plus a 12 px gap, and the dock's padding, border and page margin
 * add 38 px net: 10 links need 638 px (`sm` is 640), 12 need 758 px (`md` is
 * 768). Recheck these limits when the sizes in FLOATING_DOCK change.
 */
function floatingDockFor(linkCount: number) {
  if (linkCount <= 10) return FLOATING_DOCK.sm;
  if (linkCount <= 12) return FLOATING_DOCK.md;
  return FLOATING_DOCK.lg;
}

export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div
      data-sticky-action-bar="true"
      // The workspace ends above the square dock and is padded by the height of
      // the floating one, so bottom-0 keeps sticky page actions directly above the dock at all sizes.
      className="sticky bottom-0 z-30 border-t bg-background/95 pb-safe backdrop-blur"
    >
      <div className="flex items-center justify-end gap-2 px-4 py-3 sm:px-6">
        {children}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations("AppShell");
  const pathname = usePathname();
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const [localSettings, setLocalSettings] = useState<LocalLauncherSettings>(
    DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  );
  const unreadRequests = useTableRequestUnread();

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setLocalSettings(readLocalLauncherSettings());
    });
    const handleLocalSettingsChange = (event: Event) => {
      const next = (event as CustomEvent<LocalLauncherSettings>).detail;
      if (next) setLocalSettings(next);
    };
    window.addEventListener(LOCAL_SETTINGS_EVENT, handleLocalSettingsChange);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener(
        LOCAL_SETTINGS_EVENT,
        handleLocalSettingsChange,
      );
    };
  }, []);

  const configuredNavbarItems = localSettings.navbarApps
    .map((key) => NAVBAR_APP_ITEMS.find((item) => item.key === key))
    .filter((item): item is NavItem => Boolean(item))
    .filter((item) => {
      if (item.key === "staff" || item.key === "subscription")
        return me.data?.userRole === "OWNER";
      if (item.key === "staffWorkspace")
        return (
          me.data?.userRole === "CASHIER" || me.data?.userRole === "WAITER"
        );
      if (item.key === "tables") return mayUser(me.data, "TABLES_READ");
      if (item.key === "menu") return mayUser(me.data, "CATALOG_READ");
      if (item.key === "stock") return mayUser(me.data, "STOCK_READ");
      if (item.key === "qrMenus") return mayUser(me.data, "QR_MENUS_READ");
      if (item.key === "requests")
        return mayUser(me.data, "TABLE_REQUESTS_READ");
      if (item.key === "reports") return mayUser(me.data, "REPORTS_READ");
      return true;
    });
  /* Home stays reachable; every other navbar entry follows the saved order. */
  const visibleDockItems = [
    DOCK_ITEMS[0],
    ...configuredNavbarItems,
    ...(process.env.NODE_ENV === "development" ? [DEV_NOTIFICATION_ITEM] : []),
  ];
  const floating = floatingDockFor(visibleDockItems.length);

  return (
    // The cutout padding sits on the shell and not on the scroller, so sticky
    // page headers also stop below the camera.
    <div className="pos-os-wallpaper relative flex h-dvh flex-col overflow-hidden pt-cutout px-cutout">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-base focus:font-medium focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        {t("skipToContent")}
      </a>
      <div
        id="main-content"
        tabIndex={-1}
        // `relative` keeps absolutely positioned content (such as sr-only file
        // inputs) inside this scroller; otherwise it stretches the document and
        // adds a second scrollbar with empty space below the dock.
        className={cn(
          "pos-os-scrollbar relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain outline-none",
          floating.workspace,
        )}
      >
        {children}
      </div>

      <div className={cn("shrink-0", floating.frame)}>
        <nav
          aria-label={t("navLabel")}
          data-app-nav="bottom"
          data-os-dock="true"
          // pb-safe sits on the bar itself, so its background also fills the
          // area under the phone's home indicator.
          className={cn(
            "pos-os-dock pointer-events-auto flex w-full overflow-x-auto border-t bg-card/95 pb-safe backdrop-blur",
            floating.nav,
          )}
        >
          {visibleDockItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const label = t(`nav.${item.key}`);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                title={label}
                onClick={
                  item.key === "notificationTest"
                    ? (event) => {
                        event.preventDefault();
                        pushDemoNotification();
                      }
                    : undefined
                }
                className={cn(
                  // The bar clips its overflow, so its focus ring is drawn
                  // inside the link; on the active link it needs a color that
                  // differs from the primary background.
                  "relative touch-target grid h-12 flex-1 place-items-center transition focus-visible:outline-2 focus-visible:-outline-offset-4",
                  active
                    ? "bg-primary text-primary-foreground focus-visible:outline-primary-foreground"
                    : "text-foreground hover:bg-accent focus-visible:outline-ring",
                  floating.link,
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                {item.key === "requests" && unreadRequests > 0 && (
                  <span
                    aria-label={t("nav.requestsUnread", {
                      count: unreadRequests,
                    })}
                    className={cn(
                      "absolute top-1 right-1 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-destructive-foreground",
                      floating.badge,
                    )}
                  >
                    {unreadRequests > 99 ? "99+" : unreadRequests}
                  </span>
                )}
                <span className="sr-only">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
