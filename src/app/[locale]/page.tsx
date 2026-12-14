/*
 * Localized placeholder home page. All visible copy comes from the committed
 * message files, while hreflang alternates point search engines at both
 * prefixed versions. Item 2.1 replaces the placeholder with marketing copy.
 */
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();

  return {
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        tr: "/tr",
        "x-default": "/en",
      },
    },
  };
}

export default function HomePage() {
  const t = useTranslations("HomePage");

  return (
    <main className="mx-auto flex min-h-dvh max-w-prose flex-col justify-center px-4 py-8">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-base">{t("description")}</p>
    </main>
  );
}
