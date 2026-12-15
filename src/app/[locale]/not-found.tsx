/*
 * Localized segment not-found page (PLAN items 2.4 and 2.6). Catches
 * notFound() thrown within the [locale] segment, including the catch-all
 * route below, so unmatched URLs render inside the localized layout with
 * fonts, theme and translations. Item 2.6 applies the brand identity: the
 * empty-cup illustration in a reserved square box, display heading and a
 * single 48px primary action back home.
 */
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFoundPage");
  return (
    <main className="mx-auto flex min-w-0 max-w-6xl flex-col items-center px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex w-full max-w-prose flex-col items-center gap-6 rounded-3xl border bg-card p-6 text-center text-card-foreground sm:p-10">
        <div className="relative aspect-square w-full max-w-56 min-w-0">
          <Image
            src="/brand/empty-cup.svg"
            alt={t("imageAlt")}
            fill
            sizes="(max-width: 768px) 224px, 224px"
            className="object-contain"
          />
        </div>
        <h1 className="text-4xl font-semibold break-words">{t("title")}</h1>
        <p className="max-w-prose text-base break-words text-muted-foreground">
          {t("body")}
        </p>
        <Link
          href="/"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("homeCta")}
          <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
        </Link>
      </div>
    </main>
  );
}
