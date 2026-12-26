/*
 * Shown instead of the POS screens outside working hours: what happened, and
 * the ways out (another business, sign out, check again).
 */
"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Building2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { WorkingHoursSchedule } from "@/features/work/types";
import { Link } from "@/i18n/navigation";

export function OutsideHoursScreen({
  businessName,
  schedule,
  checking,
  onCheck,
  children,
}: {
  businessName: string | null;
  schedule: WorkingHoursSchedule | null;
  checking: boolean;
  onCheck: () => void;
  /** "End work", while a shift is still open. */
  children?: ReactNode;
}) {
  const t = useTranslations("OutsideHours");

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] text-foreground">
      <section className="flex w-full max-w-md flex-col gap-4 rounded-3xl border bg-card p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Clock aria-hidden="true" className="size-8" />
        </span>
        <h1 className="text-2xl font-semibold break-words">{t("title")}</h1>
        <p className="text-base break-words text-muted-foreground">
          {businessName
            ? t("body", { business: businessName })
            : t("bodyUnnamed")}
        </p>
        {schedule?.startTime && schedule.endTime && (
          <p className="rounded-2xl bg-muted px-4 py-3 text-lg font-semibold tabular-nums">
            {t("hours", { start: schedule.startTime, end: schedule.endTime })}
          </p>
        )}
        {children}
        <Link
          href="/signed-in"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Building2 aria-hidden="true" className="size-5" />
          {t("businesses")}
        </Link>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="min-h-12"
          disabled={checking}
          onClick={onCheck}
        >
          {checking ? t("checking") : t("check")}
        </Button>
        <SignOutButton className="min-h-12 sm:w-full" />
        <p className="text-sm text-muted-foreground">{t("ownerNote")}</p>
      </section>
    </main>
  );
}
