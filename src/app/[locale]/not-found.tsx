/*
 * Localized POS OS not-found page (PLAN items 2.4 and 2.6). It uses the same
 * system chrome language as the authenticated POS workspace: status strip,
 * app icon, error code and one clear escape route.
 */
import { useTranslations } from "next-intl";
import { ArrowLeft, Blocks } from "lucide-react";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFoundPage");
  return (
    <main className="mx-auto flex min-h-dvh min-w-0 max-w-6xl items-center justify-center px-4 py-8 sm:px-6">
      <div className="flex w-full max-w-xl flex-col overflow-hidden rounded-3xl border bg-card text-card-foreground shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-4 text-sm text-muted-foreground sm:px-6">
          <span className="font-semibold uppercase tracking-[0.18em] text-primary">
            POS OS
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="size-2 rounded-full bg-amber-500"
              aria-hidden="true"
            />
            {t("title")}
          </span>
        </div>
        <div className="flex flex-col items-center gap-6 p-6 text-center sm:p-10">
          <div className="grid size-20 place-items-center rounded-3xl bg-primary/10 text-primary ring-1 ring-primary/20">
            <Blocks aria-label={t("imageAlt")} className="size-10" />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              404
            </p>
            <h1 className="mt-2 text-4xl font-semibold break-words">
              {t("title")}
            </h1>
            <p className="mt-3 max-w-prose text-base break-words text-muted-foreground">
              {t("body")}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-5 shrink-0" />
            {t("homeCta")}
          </Link>
        </div>
      </div>
    </main>
  );
}
