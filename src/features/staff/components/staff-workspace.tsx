/*
 * Staff-facing work center. It is separate from the owner-only staff
 * management page: staff can orient themselves and open frequent POS tools,
 * while authorization remains owned by the backend route guard and API.
 */
"use client";

import { Armchair, BookOpen, LoaderCircle, ReceiptText } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Banner } from "@/components/banner";
import { useMe } from "@/features/auth/hooks/use-me";
import { useGetStaffProfile } from "@/features/staff/hooks/staff-profile-hooks";
import { useSessionState } from "@/lib/session/use-session-state";

export function StaffWorkspace() {
  const t = useTranslations("StaffWorkspace");
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const profile = useGetStaffProfile({
    enabled:
      sessionState.status === "signed-in" &&
      Boolean(me.data?.businessId) &&
      (me.data?.userRole === "CASHIER" || me.data?.userRole === "WAITER"),
  });
  const role = me.data?.userRole;
  const isCashier = role === "CASHIER";
  const businessName =
    typeof me.data?.businessName === "string" ? me.data.businessName : null;

  if (profile.isLoading || me.isLoading) {
    return (
      <main
        className="grid min-h-full place-items-center p-6"
        data-staff-workspace="true"
      >
        <div
          className="flex items-center gap-3 text-muted-foreground"
          role="status"
        >
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          <span>{t("loading")}</span>
        </div>
      </main>
    );
  }

  if (profile.isError || me.isError || !me.data) {
    return (
      <main
        className="mx-auto flex min-h-full w-full max-w-3xl items-center p-4 sm:p-8"
        data-staff-workspace="true"
      >
        <Banner
          variant="error"
          title={t("errorTitle")}
          description={t("errorBody")}
        />
      </main>
    );
  }

  const actions = [
    { href: "/tables" as const, icon: Armchair, key: "tables" as const },
    { href: "/bills" as const, icon: ReceiptText, key: "bills" as const },
    { href: "/menu" as const, icon: BookOpen, key: "menu" as const },
  ];

  return (
    <main className="min-h-full" data-staff-workspace="true">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-8 lg:p-10">
        <header className="rounded-3xl border bg-card p-5 shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("welcome", { name: profile.data?.name ?? me.data.userName })}
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-accent px-3 py-2 font-medium">
              {isCashier ? t("roles.cashier") : t("roles.waiter")}
            </span>
            {businessName && (
              <span className="rounded-full border px-3 py-2 text-muted-foreground">
                {businessName}
              </span>
            )}
          </div>
        </header>

        {me.data.businessStatus !== "ACTIVE" && (
          <Banner
            variant="warning"
            title={t("readOnlyTitle")}
            description={t("readOnlyBody")}
          />
        )}

        <section
          aria-labelledby="staff-workspace-actions"
          className="space-y-4"
        >
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              {t("actionsEyebrow")}
            </p>
            <h2
              id="staff-workspace-actions"
              className="mt-1 text-2xl font-semibold"
            >
              {t("actionsTitle")}
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {actions.map(({ href, icon: Icon, key }) => (
              <Link
                key={key}
                href={href}
                className="group flex min-h-32 flex-col justify-between rounded-3xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-primary/15 text-primary">
                  <Icon aria-hidden="true" className="size-6" />
                </span>
                <span className="mt-6 text-lg font-semibold">
                  {t(`actions.${key}`)}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <p className="max-w-prose text-sm text-muted-foreground">
          {t("honesty")}
        </p>
      </div>
    </main>
  );
}
