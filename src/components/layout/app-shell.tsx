/*
 * POS app shell (item 1.2, unified OS dock). Client component because active-link
 * state comes from the current pathname; pages still server-render through it.
 * Navigation uses one persistent floating bottom OS dock across every
 * authenticated route and every viewport (phone, tablet, desktop) with no left
 * global sidebar. Six core destinations keep >= 44x44 px touch targets even at
 * 320 px width without horizontal overflow.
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
  ReceiptText,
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
    | "bills"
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
  { key: "bills", href: "/bills", icon: ReceiptText },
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

const focusClassName =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div
      data-sticky-action-bar="true"
      // The shared OS dock lives outside the scrollable workspace container, so
      // bottom-0 keeps sticky page actions directly above the dock at all sizes.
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
      if (item.key === "stock")
        return me.data?.userRole === "OWNER" || me.data?.userRole === "CASHIER";
      if (item.key === "qrMenus")
        return (
          me.data?.userRole === "OWNER" ||
          me.data?.userRole === "CASHIER" ||
          me.data?.userRole === "WAITER"
        );
      if (item.key === "reports") return me.data?.userRole !== "WAITER";
      return true;
    });
  /* Home stays reachable; every other navbar entry follows the saved order. */
  const visibleDockItems = [
    DOCK_ITEMS[0],
    ...configuredNavbarItems,
    ...(process.env.NODE_ENV === "development" ? [DEV_NOTIFICATION_ITEM] : []),
  ];

  return (
    <div className="pos-os-wallpaper flex h-dvh flex-col overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-base focus:font-medium focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        {t("skipToContent")}
      </a>
      <div
        id="main-content"
        tabIndex={-1}
        className="pos-os-scrollbar min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain outline-none"
      >
        {children}
      </div>

      <div className="shrink-0 px-2 pb-safe pt-2 sm:px-4 sm:pb-3">
        <nav
          aria-label={t("navLabel")}
          data-app-nav="bottom"
          data-os-dock="true"
          className="pos-os-dock mx-auto flex w-full max-w-xl items-center justify-start gap-1 overflow-x-auto rounded-3xl border bg-card/85 p-1 shadow-xl shadow-primary/10 backdrop-blur sm:justify-center sm:gap-3 sm:p-2 md:w-fit md:max-w-full md:overflow-visible"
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
                  "relative touch-target grid size-11 shrink-0 place-items-center rounded-2xl transition sm:size-12",
                  focusClassName,
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-foreground hover:bg-accent",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                {item.key === "requests" && unreadRequests > 0 && (
                  <span
                    aria-label={t("nav.requestsUnread", {
                      count: unreadRequests,
                    })}
                    className="absolute right-0 top-0 grid min-w-5 -translate-y-1/3 translate-x-1/3 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-destructive-foreground"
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
