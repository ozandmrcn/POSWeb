/*
 * Minimal server-rendered language switcher. Links rather than a client-side
 * select keep the initial bundle small and let next-intl's proxy set the
 * remembered locale cookie when a prefixed route is visited.
 */
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function LocaleSwitcher() {
  const activeLocale = useLocale();
  const t = useTranslations("LocaleSwitcher");

  return (
    <nav aria-label={t("label")}>
      <ul className="flex gap-2">
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href="/"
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
