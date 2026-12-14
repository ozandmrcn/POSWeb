/*
 * Features page (PLAN item 2.2). Placeholder copy in both locales until the
 * owner supplies final marketing text.
 */
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    alternates: {
      canonical: `/${locale}/features`,
      languages: {
        en: "/en/features",
        tr: "/tr/features",
        "x-default": "/en/features",
      },
    },
  };
}

export default function FeaturesPage() {
  const t = useTranslations("FeaturesPage");
  const items = t.raw("items") as string[];
  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-base text-muted-foreground">{t("intro")}</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item} className="rounded-md border p-4">
            {item}
          </li>
        ))}
      </ul>
    </main>
  );
}
