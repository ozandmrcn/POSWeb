/*
 * POS app shell (item 1.2). Client component because active-link state
 * comes from the current pathname; pages still server-render through it.
 * Navigation follows the locked dimensions: a persistent bottom dock with six
 * primary destinations on phones, an icon side rail from md, and a full
 * labelled sidebar from xl. The aside is one element whose width and label
 * presentation change at xl, so rail and sidebar never duplicate DOM.
 * Bottom-nav labels use the caption text size on purpose: five labelled
 * 44px targets must fit a 320px phone, and the labels are meta text, not
 * body copy. Rail labels wrap inside the rail width instead of overflowing.
 */
"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  Activity,
  ChartColumn,
  CreditCard,
  LayoutDashboard,
  Receipt,
  UserRound,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { cn } from "@/lib/utils";

type NavItem = {
  key: string;
  href: string;
  icon: LucideIcon;
};

const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "tables", href: "/tables", icon: Armchair },
  { key: "bills", href: "/bills", icon: Receipt },
  { key: "menu", href: "/menu", icon: UtensilsCrossed },
  { key: "reports", href: "/reports", icon: ChartColumn },
  { key: "staff", href: "/staff", icon: Users },
  { key: "profile", href: "/profile", icon: UserRound },
  { key: "subscription", href: "/subscription", icon: CreditCard },
];

// The phone dock stays identical across app routes so navigation feels like a
// persistent operating-system dock; the sidebar exposes the remaining tools.
const BOTTOM_NAV_KEYS = [
  "dashboard",
  "tables",
  "bills",
  "menu",
  "reports",
  "profile",
];

const focusClassName =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div
      data-sticky-action-bar="true"
      // bottom-16 on phones keeps the bar clear of the 64px bottom
      // navigation, which is also sticky and would otherwise cover it;
      // from md the bottom navigation is gone, so the bar pins to 0.
      className="sticky bottom-16 z-30 border-t bg-background/95 pb-safe backdrop-blur md:bottom-0"
    >
      <div className="flex items-center justify-end gap-2 px-4 py-3 sm:px-6">
        {children}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations("AppShell");
  const siteName = useTranslations("Metadata")("siteName");
  const pathname = usePathname();
  const isOperatingSystemHome = pathname === "/dashboard";
  const activeApp = NAV_ITEMS.find((item) => item.href === pathname);

  const renderSideLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = pathname === item.href;
    return (
      <Link
        key={item.key}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "touch-target group relative flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-center text-foreground transition-colors xl:flex-row xl:gap-3 xl:px-3 xl:text-left",
          focusClassName,
          active &&
            "bg-sidebar-accent font-medium text-sidebar-accent-foreground shadow-sm",
        )}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute inset-y-2 left-0 hidden w-1 rounded-full bg-sidebar-primary xl:block"
          />
        )}
        <Icon aria-hidden="true" className="size-6 shrink-0" />
        <span className="text-xs leading-tight break-words xl:text-base xl:leading-normal">
          {t(`nav.${item.key}`)}
        </span>
      </Link>
    );
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
      {!isOperatingSystemHome && (
        <aside
          data-app-nav="side"
          className="sticky top-0 hidden h-dvh w-20 shrink-0 flex-col border-r bg-sidebar md:flex xl:w-64"
        >
          <div className="flex min-h-16 items-center justify-center border-b px-2 xl:justify-start xl:px-4">
            <span className="flex min-w-0 items-center gap-2 text-lg font-semibold text-sidebar-foreground">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
                <UtensilsCrossed aria-hidden="true" className="size-5" />
              </span>
              <span className="hidden min-w-0 xl:block">
                <span className="block truncate">{siteName}</span>
                <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                  {t("workspaceMode")}
                </span>
              </span>
            </span>
          </div>
          <nav
            aria-label={t("navLabel")}
            className="pos-os-scrollbar min-h-0 flex-1 overflow-y-auto p-2 xl:p-3"
          >
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.key}>{renderSideLink(item)}</li>
              ))}
            </ul>
          </nav>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!isOperatingSystemHome && (
          <header
            data-app-chrome="true"
            className="sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-border/60 bg-background/85 px-4 backdrop-blur-xl sm:px-6"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <UtensilsCrossed aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  {t("systemLabel")}
                </p>
                <p className="truncate text-base font-semibold">
                  {activeApp ? t(`nav.${activeApp.key}`) : siteName}
                </p>
              </div>
            </div>
            <span className="hidden items-center gap-2 rounded-full border border-border/70 bg-muted/50 px-3 py-1.5 text-xs font-medium text-muted-foreground sm:inline-flex">
              <Activity
                aria-hidden="true"
                className="size-3.5 text-status-free"
              />
              {t("systemOnline")}
            </span>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Link
                href="/signed-in"
                aria-label={t("sessionLink")}
                title={t("sessionLink")}
                className="hidden min-h-11 min-w-11 items-center justify-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:bg-accent sm:inline-flex"
              >
                <UserRound aria-hidden="true" className="size-5" />
              </Link>
              <LocaleSwitcher />
              <ThemeSwitcher />
            </div>
          </header>
        )}

        <div className="pos-os-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>

        {!isOperatingSystemHome && (
          <nav
            aria-label={t("navLabel")}
            data-app-nav="bottom"
            data-os-dock="true"
            className="sticky bottom-0 z-40 border-t bg-background pb-safe md:hidden"
          >
            <ul className="grid min-h-16 grid-cols-6">
              {NAV_ITEMS.filter((item) =>
                BOTTOM_NAV_KEYS.includes(item.key),
              ).map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <li key={item.key} className="min-w-0">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "touch-target flex min-w-0 items-center justify-center rounded-xl text-center text-foreground",
                        focusClassName,
                        active && "bg-accent font-medium",
                      )}
                      title={t(`nav.${item.key}`)}
                    >
                      <Icon aria-hidden="true" className="size-6 shrink-0" />
                      <span className="sr-only">{t(`nav.${item.key}`)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
