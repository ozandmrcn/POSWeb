/*
 * Admin shell (item 1.2). Desktop-friendly sidebar from md, and on phones
 * the same destinations become a labelled horizontally scrollable chip row
 * under the header: the page itself never scrolls sideways, only the nav
 * container does, and every chip keeps the 44px touch target. This shell
 * is purely visual; the separate admin session arrives in Phase 9 and must
 * not be mixed with the POS app shell or its navigation state.
 */
"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import {
  BuildingComplex,
  CreditCard,
  LayoutDashboard,
  Palette,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { ONLINE_PAYMENTS_AVAILABLE } from "@/lib/features";
import { cn } from "@/lib/utils";

const NAV_ITEMS: { key: string; href: string; icon: LucideIcon }[] = [
  { key: "overview", href: "/admin", icon: LayoutDashboard },
  { key: "businesses", href: "/admin/businesses", icon: BuildingComplex },
  { key: "subscriptions", href: "/admin/subscriptions", icon: CreditCard },
  { key: "users", href: "/admin/users", icon: Users },
  { key: "onlinePayments", href: "/admin/online-payments", icon: Wallet },
  { key: "design", href: "/admin/design/tokens", icon: Palette },
];

const focusClassName =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("AdminShell");
  const pathname = usePathname();
  const activeItem = NAV_ITEMS.find(
    (item) =>
      pathname === item.href ||
      (item.href !== "/admin" && pathname.startsWith(`${item.href}/`)),
  );
  const ActiveIcon = activeItem?.icon ?? LayoutDashboard;
  const activeKey = activeItem?.key ?? "overview";

  return (
    <div className="flex min-h-dvh flex-col px-cutout md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-base focus:font-medium focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        {t("skipToContent")}
      </a>
      <aside
        data-admin-nav="side"
        className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-background md:flex"
      >
        <div className="relative overflow-hidden border-b px-4 py-5">
          <div className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-primary/10 blur-2xl" />
          <div className="relative flex min-w-0 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <ShieldCheck aria-hidden="true" className="size-6" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-medium uppercase tracking-[0.16em] text-primary">
                {t("workspaceLabel")}
              </span>
              <span className="mt-0.5 block truncate text-lg font-semibold tracking-tight">
                {t("title")}
              </span>
            </span>
          </div>
        </div>
        <nav
          aria-label={t("navLabel")}
          className="min-h-0 flex-1 overflow-y-auto p-2"
        >
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "touch-target flex items-center gap-3 rounded-md px-3 text-base text-foreground",
                      focusClassName,
                      active && "bg-accent font-medium",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-6 shrink-0" />
                    <span className="min-w-0 break-words">
                      {t(`nav.${item.key}`)}
                      {item.key === "onlinePayments" &&
                        !ONLINE_PAYMENTS_AVAILABLE && (
                          <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                            {t("soonBadge")}
                          </span>
                        )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 px-3 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[100rem] flex-wrap items-center justify-between gap-3 pt-cutout">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/12 text-primary shadow-sm md:size-11">
                <ActiveIcon aria-hidden="true" className="size-5 md:size-6" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium uppercase tracking-[0.16em] text-primary">
                  {t("workspaceLabel")}
                </p>
                <h1 className="truncate font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                  {t(`nav.${activeKey}`)}
                </h1>
              </div>
            </div>
            <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto sm:gap-3">
              <span className="hidden items-center gap-2 rounded-full border bg-card/70 px-3 py-2 text-sm text-muted-foreground lg:inline-flex">
                <span className="size-2.5 rounded-full bg-status-free shadow-[0_0_0_0.25rem] shadow-status-free/15" />
                {t("secureWorkspace")}
              </span>
              <div className="flex items-center gap-1 rounded-2xl border border-border/70 bg-card/70 p-1 shadow-sm">
                <LocaleSwitcher />
                <ThemeSwitcher />
              </div>
            </div>
          </div>
        </header>

        <nav
          aria-label={t("navLabel")}
          data-admin-nav="top"
          className="border-b bg-background md:hidden"
        >
          <ul className="flex gap-1 overflow-x-auto px-3 py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.key} className="shrink-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "touch-target inline-flex items-center rounded-full border px-4 text-base whitespace-nowrap text-foreground",
                      focusClassName,
                      active && "bg-accent font-medium",
                    )}
                  >
                    {t(`nav.${item.key}`)}
                    {item.key === "onlinePayments" &&
                      !ONLINE_PAYMENTS_AVAILABLE && (
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          {t("soonBadge")}
                        </span>
                      )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 outline-none"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
