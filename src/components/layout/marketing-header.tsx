/*
 * Marketing header (item 1.2). This is a client component because the mobile
 * menu toggle and active-link detection need interaction state; the markup
 * is still server-rendered to HTML. Below md the navigation collapses into
 * a toggleable panel under the header; from md the links sit inline. The
 * menu closes on Escape and on navigation, and the toggle always exposes
 * its state with aria-expanded. All targets use the 44px touch token.
 * Locale and theme switchers move into the mobile menu below md to prevent
 * horizontal overflow at 320px while keeping 44px touch targets.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, UtensilsCrossed, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { key: "home", href: "/" },
  { key: "features", href: "/features" },
  { key: "pricing", href: "/pricing" },
  { key: "menus", href: "/menus" },
  { key: "contact", href: "/contact" },
] as const;

// Auth entry points (plan 3.3): desktop shows them as header actions;
// on phones they live at the end of the collapsible menu so the 320px
// bar keeps only the brand, switchers and menu button.
const AUTH_ITEMS = [
  { key: "login", href: "/login" },
  { key: "register", href: "/register" },
] as const;

const linkClassName =
  "touch-target inline-flex items-center gap-2 rounded-md px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function MarketingHeader() {
  const t = useTranslations("MarketingShell");
  const siteName = useTranslations("Metadata")("siteName");
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-base focus:font-medium focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        {t("skipToContent")}
      </a>
      <header
        className="sticky top-0 z-40 border-b bg-background/95 pt-cutout backdrop-blur"
        onKeyDown={(event) => {
          if (event.key === "Escape") setMenuOpen(false);
        }}
      >
        <div className="mx-auto flex min-h-16 w-full max-w-6xl min-w-0 flex-wrap items-center gap-2 px-4 sm:px-6">
          <Link
            href="/"
            className={cn(linkClassName, "min-w-0 px-2 text-lg font-semibold")}
          >
            {/* Brand mark (item 2.6): the fork-and-knife glyph sits on the
              primary token tile, so the header identity follows the theme. */}
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"
            >
              <UtensilsCrossed className="size-5" />
            </span>
            <span className="truncate font-heading text-xl">{siteName}</span>
          </Link>

          <nav
            aria-label={t("nav.label")}
            data-marketing-nav="desktop"
            className="ml-4 hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className={cn(
                  linkClassName,
                  pathname === item.href && "bg-accent font-medium",
                )}
              >
                {t(`nav.${item.key}`)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-2">
            {/* Auth actions from md (plan 3.3); phones reach them via the menu. */}
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/login"
                className="touch-target inline-flex items-center rounded-lg border px-4 text-base font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("nav.login")}
              </Link>
              <Link
                href="/register"
                className="touch-target inline-flex items-center rounded-lg bg-primary px-4 text-base font-medium whitespace-nowrap text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("nav.register")}
              </Link>
            </div>
            {/* Switchers visible from md; hidden below md to prevent overflow */}
            <div className="hidden md:flex items-center gap-2">
              <LocaleSwitcher />
              <ThemeSwitcher />
            </div>
            <button
              type="button"
              data-marketing-menu-button="true"
              aria-expanded={menuOpen}
              aria-controls="marketing-mobile-menu"
              aria-label={menuOpen ? t("menu.close") : t("menu.open")}
              onClick={() => setMenuOpen((open) => !open)}
              className={cn(
                linkClassName,
                "touch-target shrink-0 justify-center border px-0 md:hidden",
              )}
            >
              {menuOpen ? (
                <X aria-hidden="true" className="size-6" />
              ) : (
                <Menu aria-hidden="true" className="size-6" />
              )}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="marketing-mobile-menu"
            aria-label={t("nav.label")}
            data-marketing-nav="mobile"
            className="border-t bg-background px-4 py-2 md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    // Navigation always collapses the menu so the panel never
                    // covers the page the user just chose.
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      linkClassName,
                      "w-full",
                      pathname === item.href && "bg-accent font-medium",
                    )}
                  >
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
              {AUTH_ITEMS.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      linkClassName,
                      "w-full",
                      pathname === item.href && "bg-accent font-medium",
                    )}
                  >
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
            {/* Locale and theme switchers inside mobile menu below md */}
            <div className="mt-4 flex flex-col gap-2">
              <LocaleSwitcher />
              <ThemeSwitcher />
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
