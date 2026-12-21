"use client";

/*
 * Locale switcher. Stays a client component so it can read the current
 * pathname and keep the user on the same page when changing language.
 * next-intl writes the remembered locale cookie when a prefixed route is
 * visited, so no extra cookie handling is needed here.
 */
import { Suspense } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { routing } from "@/i18n/routing";

type LocaleSwitcherProps = {
  shortLabels?: boolean;
  /**
   * Compact variant for embedded surfaces (for example the public QR menu
   * hero): short labels and hero-friendly colors while keeping the 44px
   * touch target required by AGENTS.md.
   */
  compact?: boolean;
};

function Switcher({
  shortLabels = false,
  compact = false,
}: LocaleSwitcherProps) {
  const activeLocale = useLocale();
  const t = useTranslations("LocaleSwitcher");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = Object.fromEntries(searchParams.entries());
  const useShortLabels = shortLabels || compact;

  return (
    <nav aria-label={t("label")}>
      <ul
        className={`flex gap-1 rounded-full border p-1 shadow-sm ${compact ? "border-white/30 bg-white/15" : "border-border/70 bg-background/70"}`}
      >
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href={{ pathname, query }}
              locale={locale}
              hrefLang={locale}
              aria-current={locale === activeLocale ? "page" : undefined}
              aria-label={t(`languages.${locale}`)}
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full font-medium transition-colors ${compact ? "px-2 py-1.5 text-xs text-primary-foreground/90 hover:bg-white/20 aria-[current=page]:bg-white/25 aria-[current=page]:text-primary-foreground" : `${useShortLabels ? "px-2 py-1.5 text-xs" : "px-3 py-1.5 text-sm"} hover:bg-accent aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground`}`}
            >
              {useShortLabels ? locale.toUpperCase() : t(`languages.${locale}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function LocaleSwitcher({
  shortLabels = false,
  compact = false,
}: LocaleSwitcherProps) {
  return (
    <Suspense fallback={null}>
      <Switcher shortLabels={shortLabels} compact={compact} />
    </Suspense>
  );
}
