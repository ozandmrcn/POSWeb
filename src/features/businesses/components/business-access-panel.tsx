/*
 * Business workspace entry and switcher (Web PLAN 3.4 / 19.4, D19).
 *
 * Groups memberships by Corporate (OWNER) vs. Employee (CASHIER/WAITER) using
 * the saved device preference as the initial tab, always showing the other
 * group with its count. Switching to a business outside working hours shows
 * the notice on that card while keeping every other business usable.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  Check,
  LoaderCircle,
  LogIn,
  Plus,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mapAuthError } from "@/features/auth/auth-errors";
import { useAuthErrorText } from "@/features/auth/components/use-auth-error-text";
import { useMe } from "@/features/auth/hooks/use-me";
import {
  readStoredAccountIntent,
  roleMatchesIntent,
  writeStoredAccountIntent,
  type AccountIntent,
} from "@/features/auth/role-routing";
import { InviteCodeEntry } from "@/features/staff/components/invite-code-entry";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { useSessionState } from "@/lib/session/use-session-state";
import { useCreateBusiness } from "../hooks/use-create-business";
import { useListBusinesses } from "../hooks/use-list-businesses";
import { useSwitchBusiness } from "../hooks/use-switch-business";

interface BusinessNameValues {
  name: string;
}

export function BusinessAccessPanel() {
  const t = useTranslations("Auth.business");
  const tCommon = useTranslations("Auth.common");
  const errorText = useAuthErrorText();
  const sessionState = useSessionState();
  const router = useRouter();
  const signedIn = sessionState.status === "signed-in";
  const businesses = useListBusinesses({ enabled: signedIn });
  const me = useMe({ enabled: signedIn });
  const createBusiness = useCreateBusiness();
  const switchBusiness = useSwitchBusiness();
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [outsideHoursIds, setOutsideHoursIds] = useState<Record<string, true>>(
    {},
  );
  const [intent, setIntent] = useState<AccountIntent>(() =>
    readStoredAccountIntent(),
  );
  const [manualGroup, setManualGroup] = useState<AccountIntent | null>(null);
  const [showCreateForEmployee, setShowCreateForEmployee] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        name: z
          .string()
          .trim()
          .min(2, t("nameTooShort", { min: 2 }))
          .max(120, t("nameTooLong", { max: 120 })),
      }),
    [t],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BusinessNameValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
  });

  if (!signedIn || businesses.isLoading || me.isLoading) {
    return <PosOsLoader label={tCommon("loading")} inline />;
  }

  if (businesses.isError || me.isError) {
    return (
      <div className="flex min-w-0 flex-col gap-4">
        <Banner
          variant="error"
          title={errorText(
            mapAuthError(businesses.error ?? me.error, "business"),
          )}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void businesses.refetch();
            void me.refetch();
          }}
        >
          <RefreshCw aria-hidden="true" />
          {t("retry")}
        </Button>
      </div>
    );
  }

  const rows = businesses.data?.data ?? [];
  const activeBusinessId =
    me.data?.businessId && typeof me.data.businessId === "string"
      ? me.data.businessId
      : null;

  const corporateRows = rows.filter((b) =>
    roleMatchesIntent(b.role, "corporate"),
  );
  const employeeRows = rows.filter((b) =>
    roleMatchesIntent(b.role, "employee"),
  );

  const activeGroup: AccountIntent =
    manualGroup ??
    (intent === "corporate" && corporateRows.length > 0
      ? "corporate"
      : intent === "employee" && employeeRows.length > 0
        ? "employee"
        : corporateRows.length > 0
          ? "corporate"
          : "employee");

  const visibleRows =
    activeGroup === "corporate" ? corporateRows : employeeRows;

  const selectGroup = (group: AccountIntent) => {
    setManualGroup(group);
    setIntent(group);
    writeStoredAccountIntent(group);
  };

  const onCreate = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createBusiness.mutateAsync({ name: values.name.trim() });
      router.push("/dashboard");
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "business")));
    }
  });

  const onSwitch = async (businessId: string) => {
    setActionError(null);
    try {
      await switchBusiness.mutateAsync({ businessId });
      router.push("/dashboard");
    } catch (error) {
      if (error instanceof ApiError && error.code === "OUTSIDE_WORKING_HOURS") {
        setOutsideHoursIds((prev) => ({ ...prev, [businessId]: true }));
        return;
      }
      setActionError(errorText(mapAuthError(error, "business")));
    }
  };

  if (rows.length === 0) {
    if (intent === "employee" && !showCreateForEmployee) {
      return (
        <section className="flex w-full max-w-lg min-w-0 flex-col gap-5 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
          <WorkspaceTools label={t("workspaceTools")} />
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Users aria-hidden="true" className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
                {t("claimlessLabel")}
              </p>
              <h2 className="mt-2 break-words text-2xl font-semibold">
                {t("employeeSetupTitle")}
              </h2>
            </div>
          </div>
          <p className="text-base text-muted-foreground">
            {t("employeeSetupBody")}
          </p>
          <InviteCodeEntry />
          <div className="flex min-w-0 flex-col gap-3 border-t border-border/70 pt-4">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setShowCreateForEmployee(true)}
            >
              <Building2 aria-hidden="true" />
              {t("openOwnBusiness")}
            </Button>
          </div>
        </section>
      );
    }

    return (
      <section className="flex w-full max-w-lg min-w-0 flex-col gap-5 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
        <WorkspaceTools label={t("workspaceTools")} />
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Building2 aria-hidden="true" className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
              {t("claimlessLabel")}
            </p>
            <h2 className="mt-2 break-words text-2xl font-semibold">
              {t("createTitle")}
            </h2>
          </div>
        </div>
        <p className="text-base text-muted-foreground">{t("createBody")}</p>
        <form
          onSubmit={onCreate}
          noValidate
          className="flex min-w-0 flex-col gap-4"
        >
          {formError && <Banner variant="error" title={formError} />}
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="business-name" className="text-base font-medium">
              {t("businessName")}
            </label>
            <Input
              id="business-name"
              autoComplete="organization"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "business-name-error" : undefined}
              disabled={createBusiness.isPending}
              {...register("name")}
            />
            {errors.name && (
              <p
                id="business-name-error"
                className="text-base text-destructive"
              >
                {errors.name.message}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" disabled={createBusiness.isPending}>
            {createBusiness.isPending ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Plus aria-hidden="true" />
            )}
            {createBusiness.isPending ? t("creating") : t("createAction")}
          </Button>
        </form>
        <JoinWithInvite body={t("joinBody")} label={t("joinAction")} />
      </section>
    );
  }

  return (
    <section className="flex w-full max-w-2xl min-w-0 flex-col gap-5 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
      <WorkspaceTools label={t("workspaceTools")} />
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Building2 aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
            {t("workspaceLabel")}
          </p>
          <h2 className="mt-2 break-words text-2xl font-semibold">
            {t("chooseTitle")}
          </h2>
        </div>
      </div>
      <p className="text-base text-muted-foreground">{t("chooseBody")}</p>

      <div
        role="tablist"
        aria-label={t("workspaceLabel")}
        className="grid grid-cols-2 gap-2"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={activeGroup === "corporate"}
          variant={activeGroup === "corporate" ? "default" : "outline"}
          size="lg"
          onClick={() => selectGroup("corporate")}
        >
          <Building2 aria-hidden="true" />
          <span className="truncate">
            {t("groupCorporate", { count: corporateRows.length })}
          </span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeGroup === "employee"}
          variant={activeGroup === "employee" ? "default" : "outline"}
          size="lg"
          onClick={() => selectGroup("employee")}
        >
          <Users aria-hidden="true" />
          <span className="truncate">
            {t("groupEmployee", { count: employeeRows.length })}
          </span>
        </Button>
      </div>

      {actionError && <Banner variant="error" title={actionError} />}

      {visibleRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-5 text-base text-muted-foreground">
          {activeGroup === "corporate"
            ? t("groupEmptyCorporate")
            : t("groupEmptyEmployee")}
        </div>
      ) : (
        <div className="grid grid-cols-1 min-w-0 gap-3 sm:grid-cols-2">
          {visibleRows.map((business, index) => {
            const active = business.businessId === activeBusinessId;
            const outsideHours = Boolean(outsideHoursIds[business.businessId]);
            const key = business.businessId ?? `fallback-${index}`;
            const translatedRole = t(`roles.${business.role}`);
            return (
              <div key={key} className="flex min-w-0 flex-col gap-2">
                <button
                  type="button"
                  disabled={active || switchBusiness.isPending}
                  onClick={() => void onSwitch(business.businessId)}
                  className="flex min-h-20 min-w-0 items-center gap-3 rounded-2xl border border-border bg-background p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted disabled:cursor-default disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                    {active ? (
                      <Check
                        aria-hidden="true"
                        className="size-5 text-primary"
                      />
                    ) : (
                      <LogIn aria-hidden="true" className="size-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold">
                      {business.businessName}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {active ? t("active") : translatedRole}
                    </span>
                  </span>
                </button>
                {outsideHours && (
                  <p role="alert" className="px-2 text-sm text-destructive">
                    {t("outsideWorkingHours")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
      <JoinWithInvite body={t("joinBody")} label={t("joinAction")} />
    </section>
  );
}

/** Staff do not create a business: they join one with a code or a QR code. */
function JoinWithInvite({ body, label }: { body: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-border/70 pt-4">
      <p className="text-base text-muted-foreground">{body}</p>
      <Link
        href="/invite-redeem"
        className={buttonVariants({ variant: "outline", size: "lg" })}
      >
        <Ticket aria-hidden="true" />
        {label}
      </Link>
    </div>
  );
}

function WorkspaceTools({ label }: { label: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
      <span className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>
      <div className="flex min-w-0 items-center gap-2">
        <LocaleSwitcher />
        <ThemeSwitcher />
      </div>
    </div>
  );
}
