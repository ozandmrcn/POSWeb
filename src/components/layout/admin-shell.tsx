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
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { cn } from "@/lib/utils";

const NAV_ITEMS: { key: string; href: string; icon: LucideIcon }[] = [
  { key: "overview", href: "/admin", icon: LayoutDashboard },
  { key: "businesses", href: "/admin/businesses", icon: BuildingComplex },
  { key: "subscriptions", href: "/admin/subscriptions", icon: CreditCard },
  { key: "users", href: "/admin/users", icon: Users },
];

const focusClassName =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("AdminShell");
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside
        data-admin-nav="side"
        className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-background md:flex"
      >
        <div className="flex h-16 items-center border-b px-4">
          <span className="flex min-w-0 items-center gap-2 text-lg font-semibold">
            <ShieldCheck aria-hidden="true" className="size-6 shrink-0" />
            <span className="truncate">{t("title")}</span>
          </span>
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
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex min-h-16 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur sm:px-6">
          <span className="flex min-w-0 items-center gap-2 text-lg font-semibold md:hidden">
            <ShieldCheck aria-hidden="true" className="size-6 shrink-0" />
            <span className="truncate">{t("title")}</span>
          </span>
          <span className="hidden text-base font-medium md:block">
            {t("title")}
          </span>
          <div className="ml-auto shrink-0">
            <LocaleSwitcher />
            <ThemeSwitcher />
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
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
