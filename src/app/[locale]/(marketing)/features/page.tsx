/*
 * Features page (PLAN items 2.2 and 2.6). Placeholder copy in both locales
 * until the owner supplies final marketing text. Item 2.6 styles the raw
 * item list as brand token cards with a decorative icon chip per feature;
 * the icon order mirrors the message array order, so keep both in sync.
 */
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";
import {
  BarChart3,
  LayoutGrid,
  Receipt,
  Users,
  UtensilsCrossed,
} from "lucide-react";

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

const FEATURE_ICONS = [
  LayoutGrid,
  Receipt,
  UtensilsCrossed,
  BarChart3,
  Users,
] as const;

export default function FeaturesPage() {
  const t = useTranslations("FeaturesPage");
  const items = t.raw("items") as string[];
  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className="text-4xl font-semibold break-words">{t("title")}</h1>
      <p className="mt-3 max-w-prose text-lg text-muted-foreground">
        {t("intro")}
      </p>
      <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, index) => {
          const Icon = FEATURE_ICONS[index] ?? LayoutGrid;
          return (
            <li
              key={item}
              className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5 text-card-foreground"
            >
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"
              >
                <Icon className="size-6" />
              </span>
              <span className="text-base font-medium break-words">{item}</span>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
