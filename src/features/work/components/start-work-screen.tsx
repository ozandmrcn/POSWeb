/*
 * Shown instead of the business screens while the business counts time and
 * the shift is not started: start it, or leave.
 */
"use client";

import { useTranslations } from "next-intl";
import { Building2, Timer } from "lucide-react";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { Link } from "@/i18n/navigation";
import { StartWorkButton } from "./work-buttons";

export function StartWorkScreen({
  businessId,
  businessName,
}: {
  businessId: string;
  businessName: string | null;
}) {
  const t = useTranslations("Work");

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] text-foreground">
      <section className="flex w-full max-w-md flex-col gap-4 rounded-3xl border bg-card p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Timer aria-hidden="true" className="size-8" />
        </span>
        <h1 className="text-2xl font-semibold break-words">
          {businessName ?? t("title")}
        </h1>
        <p className="text-base text-muted-foreground">{t("startBody")}</p>
        <StartWorkButton businessId={businessId} className="h-14 text-lg" />
        <Link
          href="/signed-in"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-5 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Building2 aria-hidden="true" className="size-5" />
          {t("businesses")}
        </Link>
        <SignOutButton className="min-h-12 sm:w-full" />
      </section>
    </main>
  );
}
