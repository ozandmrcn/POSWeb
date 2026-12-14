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

function Switcher() {
  const activeLocale = useLocale();
  const t = useTranslations("LocaleSwitcher");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = Object.fromEntries(searchParams.entries());

  return (
    <nav aria-label={t("label")}>
      <ul className="flex gap-2">
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href={{ pathname, query }}
              locale={locale}
              hrefLang={locale}
              aria-current={locale === activeLocale ? "page" : undefined}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border px-3 py-2 text-base"
            >
              {t(`languages.${locale}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function LocaleSwitcher() {
  return (
    <Suspense fallback={null}>
      <Switcher />
    </Suspense>
  );
}
