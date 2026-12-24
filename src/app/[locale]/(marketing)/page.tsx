/*
 * Marketing home page (PLAN items 2.1 and 2.6). Mobile-first sections: hero,
 * features, how it works, pricing teaser and call to action. Item 2.6 applies
 * the approved brand identity (decision D8, item 1.6) on top of the semantic
 * tokens only: warm secondary hero panel, Fraunces headings (the base layer
 * maps h1-h3 to font-heading), rounded card surfaces and the brand
 * empty-cup illustration reserved at a fixed aspect ratio so images never
 * shift layout. All copy comes from the committed message files.
 */
import type { Metadata } from "next";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";
import {
  ArrowRight,
  BarChart3,
  LayoutGrid,
  Receipt,
  UtensilsCrossed,
} from "lucide-react";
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

/*
 * Feature icons stay beside their message keys so the key-to-icon pairing is
 * reviewed in one place. Icons are decorative (aria-hidden); the visible
 * text carries the meaning, so no extra accessible name is needed.
 */
const FEATURES = [
  { key: "featureTables", icon: LayoutGrid },
  { key: "featureBills", icon: Receipt },
  { key: "featureMenu", icon: UtensilsCrossed },
  { key: "featureReports", icon: BarChart3 },
] as const;

const STEPS = ["howStep1", "howStep2", "howStep3"] as const;

export default function HomePage() {
  const t = useTranslations("HomePage");

  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero: secondary token panel, display heading, primary and outline
          calls to action, then the brand illustration. On phones everything
          stacks in one column; the illustration keeps its reserved box. */}
      <section className="overflow-hidden rounded-3xl border bg-secondary text-secondary-foreground">
        <div className="grid grid-cols-1 items-center gap-8 p-6 sm:p-10 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col items-start gap-6">
            <h1 className="text-4xl leading-tight font-semibold break-words sm:text-5xl">
              {t("heroTitle")}
            </h1>
            <p className="max-w-prose text-lg break-words">{t("heroBody")}</p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("heroCtaPrimary")}
                <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-12 items-center justify-center rounded-lg border bg-background px-6 text-base font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("heroCtaSecondary")}
              </Link>
            </div>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-sm min-w-0 lg:max-w-md">
            <Image
              src="/brand/empty-cup.svg"
              alt={t("heroImageAlt")}
              fill
              preload
              sizes="(max-width: 1024px) 100vw, 448px"
              className="object-contain"
            />
          </div>
        </div>
      </section>

      {/* Feature highlights as token cards; the icon chip uses the accent
          surface so it reads as a soft brand tile in both themes. */}
      <section className="py-10 sm:py-12">
        <h2 className="text-3xl font-semibold break-words">
          {t("featuresTitle")}
        </h2>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <li
              key={feature.key}
              className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5 text-card-foreground"
            >
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"
              >
                <feature.icon className="size-6" />
              </span>
              <span className="text-base break-words">{t(feature.key)}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works: a real ordered list, with the step number repeated as
          a decorative primary disc (the order itself is the semantics). */}
      <section className="py-10 sm:py-12">
        <h2 className="text-3xl font-semibold break-words">{t("howTitle")}</h2>
        <ol className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step}
              className="flex min-w-0 items-start gap-4 rounded-2xl border bg-card p-5 text-card-foreground"
            >
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-base font-semibold text-primary-foreground"
              >
                {index + 1}
              </span>
              <span className="min-w-0 pt-2 text-base break-words">
                {t(step)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Pricing teaser closes the page on a brand accent surface with the
          single clear next action, matching the hero call-to-action style. */}
      <section className="rounded-3xl border bg-accent p-6 text-accent-foreground sm:p-10">
        <p className="max-w-prose text-xl break-words">{t("pricingTeaser")}</p>
        <Link
          href="/pricing"
          className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("pricingCta")}
          <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
        </Link>
      </section>
    </main>
  );
}
