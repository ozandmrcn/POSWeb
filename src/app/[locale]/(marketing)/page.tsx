/*
 * Marketing home page (PLAN item 2.1). Mobile-first sections: hero, features,
 * how it works, pricing teaser and call to action. All copy comes from the
 * committed message files; images use next/image with a reserved aspect ratio.
 */
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";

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
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-12">
      <section className="flex flex-col items-start gap-6 py-8">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("heroTitle")}</h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("heroBody")}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/pricing"
            className="inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-6 text-base font-medium text-primary-foreground"
          >
            {t("heroCtaPrimary")}
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-md border px-6 text-base font-medium"
          >
            {t("heroCtaSecondary")}
          </Link>
        </div>
      </section>

      <section className="py-8">
        <h2 className="text-2xl font-semibold">{t("featuresTitle")}</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          <li className="rounded-md border p-4">{t("featureTables")}</li>
          <li className="rounded-md border p-4">{t("featureBills")}</li>
          <li className="rounded-md border p-4">{t("featureMenu")}</li>
          <li className="rounded-md border p-4">{t("featureReports")}</li>
        </ul>
      </section>

      <section className="py-8">
        <h2 className="text-2xl font-semibold">{t("howTitle")}</h2>
        <ol className="mt-4 flex flex-col gap-3">
          <li className="rounded-md border p-4">{t("howStep1")}</li>
          <li className="rounded-md border p-4">{t("howStep2")}</li>
          <li className="rounded-md border p-4">{t("howStep3")}</li>
        </ol>
      </section>

      <section className="py-8">
        <p className="text-base text-muted-foreground">{t("pricingTeaser")}</p>
        <Link
          href="/pricing"
          className="mt-3 inline-flex min-h-11 items-center text-base font-medium underline"
        >
          {t("pricingCta")}
        </Link>
      </section>
    </main>
  );
}
