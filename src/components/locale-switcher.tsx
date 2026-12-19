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
};

function Switcher({ shortLabels = false }: LocaleSwitcherProps) {
  const activeLocale = useLocale();
  const t = useTranslations("LocaleSwitcher");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = Object.fromEntries(searchParams.entries());

  return (
    <nav aria-label={t("label")}>
      <ul className="flex gap-1 rounded-full border border-border/70 bg-background/70 p-1 shadow-sm">
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href={{ pathname, query }}
              locale={locale}
              hrefLang={locale}
              aria-current={locale === activeLocale ? "page" : undefined}
              aria-label={t(`languages.${locale}`)}
              className={`inline-flex items-center justify-center rounded-full font-medium transition-colors hover:bg-accent aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground ${shortLabels ? "min-h-9 min-w-9 px-2 py-1.5 text-xs" : "min-h-11 min-w-11 px-3 py-1.5 text-sm"}`}
            >
              {shortLabels ? locale.toUpperCase() : t(`languages.${locale}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function LocaleSwitcher({ shortLabels = false }: LocaleSwitcherProps) {
  return (
    <Suspense fallback={null}>
      <Switcher shortLabels={shortLabels} />
    </Suspense>
  );
}
