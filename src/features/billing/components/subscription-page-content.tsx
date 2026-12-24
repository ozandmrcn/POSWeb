/*
 * Subscription workspace (Web PLAN 4.1). Reads backend-owned business
 * access and public plan data, then presents the current cafe's entitlement
 * alongside every cafe membership. Plan selection starts the hosted checkout
 * flow; card data remains on the iyzico surface.
 */
"use client";

import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  CreditCard,
  LoaderCircle,
  LogIn,
  UserRound,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Link } from "@/i18n/navigation";
import type { ApiError } from "@/lib/api/client";
import type { BillingCurrency, Plan } from "@/lib/api/types";
import { mapAuthError } from "@/features/auth/auth-errors";
import { useAuthErrorText } from "@/features/auth/components/use-auth-error-text";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useListBusinesses } from "@/features/businesses/hooks/use-list-businesses";
import { useOwnedBusiness } from "@/features/businesses/hooks/use-owned-business";
import { useSwitchBusiness } from "@/features/businesses/hooks/use-switch-business";
import { usePlans } from "../hooks/use-plans";
import { useCancelSubscription } from "../hooks/use-cancel-subscription";
import { CheckoutForm } from "./checkout-form";

function getStringId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function formatMoney(plan: Plan, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: plan.currency as BillingCurrency,
    maximumFractionDigits: 2,
  }).format(plan.priceKurus / 100);
}

function getCancelErrorKey(error: unknown): "manual" | "generic" {
  if (typeof error === "object" && error !== null && "status" in error) {
    if ((error as ApiError).status === 409) return "manual";
  }
  return "generic";
}

export function SubscriptionPageContent() {
  const t = useTranslations("SubscriptionPage");
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const errorText = useAuthErrorText();
  const activeBusinessId = getStringId(me.data?.businessId);
  const businesses = useListBusinesses({ enabled: signedIn });
  const activeBusiness = useOwnedBusiness({
    targetBusinessId: activeBusinessId,
    businessId: activeBusinessId,
    enabled: signedIn && Boolean(activeBusinessId),
  });
  const plans = usePlans(activeBusinessId);
  const switchBusiness = useSwitchBusiness();
  const [selectedPlanCode, setSelectedPlanCode] = useState<string | null>(null);
  const [renewalMode, setRenewalMode] = useState(false);
  const [cancelConfirming, setCancelConfirming] = useState(false);
  const [cancelError, setCancelError] = useState<"manual" | "generic" | null>(
    null,
  );
  const [switchError, setSwitchError] = useState<string | null>(null);
  const cancelSubscription = useCancelSubscription({
    businessId: activeBusinessId,
  });

  const onSwitch = async (businessId: string) => {
    setSwitchError(null);
    try {
      await switchBusiness.mutateAsync({ businessId });
      // The switch issues a fresh access token for the target business.
      // Refetching me reloads the active business under the new identity and
      // every keyed query (owned business, plans) follows on the same page,
      // so the user never leaves the subscription workspace.
      await me.refetch();
    } catch (error) {
      setSwitchError(errorText(mapAuthError(error, "business")));
    }
  };

  if (
    !signedIn ||
    me.isLoading ||
    businesses.isLoading ||
    (Boolean(activeBusinessId) && activeBusiness.isLoading) ||
    plans.isLoading
  ) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (
    me.isError ||
    businesses.isError ||
    activeBusiness.isError ||
    plans.isError
  ) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const rows = businesses.data?.data ?? [];
  const detail = activeBusiness.data;
  const status =
    detail?.status ??
    rows.find((row) => row.businessId === activeBusinessId)?.status;
  const statusTone =
    status === "ACTIVE" ? "text-status-free" : "text-status-error";

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/profile"
            className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border bg-background px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <UserRound aria-hidden="true" className="size-5" />
            <span>{t("goToProfile")}</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </header>

      <section className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
        <div className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <div className="flex min-w-0 items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {t("activeBusiness")}
              </p>
              <h2 className="mt-2 truncate text-2xl font-semibold">
                {detail?.businessName ?? t("unknownBusiness")}
              </h2>
            </div>
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <CreditCard aria-hidden="true" className="size-6" />
            </span>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 text-base font-semibold ${statusTone}`}
            >
              {status === "ACTIVE" ? (
                <CheckCircle2 aria-hidden="true" className="size-5" />
              ) : (
                <CircleAlert aria-hidden="true" className="size-5" />
              )}
              {status ? t(`statuses.${status}`) : t("statusUnknown")}
            </span>
            {detail?.accessEndsAt && (
              <span className="inline-flex items-center gap-2 text-base text-muted-foreground">
                <CalendarDays aria-hidden="true" className="size-5" />
                {t("accessEnds", {
                  date: new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium",
                  }).format(new Date(detail.accessEndsAt)),
                })}
              </span>
            )}
          </div>
          {detail?.status === "ACTIVE" && (
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setRenewalMode(true);
                  setSelectedPlanCode(plans.data?.data[0]?.code ?? null);
                }}
                className="touch-target inline-flex items-center justify-center rounded-2xl bg-primary px-4 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("renewAction")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCancelError(null);
                  setCancelConfirming(true);
                }}
                className="touch-target inline-flex items-center justify-center rounded-2xl border border-destructive/40 px-4 font-semibold text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("cancelAction")}
              </button>
            </div>
          )}
          {cancelConfirming && (
            <div className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
              <p className="text-base font-semibold">
                {t("cancelConfirmTitle")}
              </p>
              <p className="mt-1 text-base text-muted-foreground">
                {t("cancelConfirmBody")}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={cancelSubscription.isPending}
                  onClick={async () => {
                    setCancelError(null);
                    try {
                      await cancelSubscription.mutateAsync(
                        activeBusinessId
                          ? { businessId: activeBusinessId }
                          : {},
                      );
                      setCancelConfirming(false);
                    } catch (error) {
                      setCancelError(getCancelErrorKey(error));
                    }
                  }}
                  className="touch-target inline-flex items-center justify-center rounded-2xl bg-destructive px-4 font-semibold text-destructive-foreground disabled:opacity-60"
                >
                  {cancelSubscription.isPending
                    ? t("cancelSubmitting")
                    : t("cancelConfirmAction")}
                </button>
                <button
                  type="button"
                  onClick={() => setCancelConfirming(false)}
                  className="touch-target inline-flex items-center justify-center rounded-2xl border px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {t("cancelKeepAction")}
                </button>
              </div>
            </div>
          )}
          {cancelError && (
            <div className="mt-4">
              <Banner
                variant="error"
                title={t(`cancelErrors.${cancelError}`)}
                description={t("cancelErrors.body")}
              />
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <h2 className="text-xl font-semibold">{t("businessesTitle")}</h2>
          <div className="mt-4 flex min-w-0 flex-col gap-2">
            {rows.map((business) => {
              const active = business.businessId === activeBusinessId;
              return (
                <div
                  key={
                    business.businessId ?? `fallback-${business.businessName}`
                  }
                  className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-background px-3 py-3"
                >
                  <span className="min-w-0 truncate text-base font-medium">
                    {business.businessName}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {active ? (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-status-free">
                        <CheckCircle2 aria-hidden="true" className="size-4" />
                        {t("activeWorkspace")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={switchBusiness.isPending}
                        onClick={() => void onSwitch(business.businessId)}
                        className="touch-target inline-flex items-center gap-2 rounded-xl border px-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                      >
                        {switchBusiness.isPending ? (
                          <LoaderCircle
                            aria-hidden="true"
                            className="size-4 animate-spin"
                          />
                        ) : (
                          <LogIn aria-hidden="true" className="size-4" />
                        )}
                        <span>{t("switchWorkspace")}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {switchError && (
        <div className="mt-4">
          <Banner variant="error" title={switchError} />
        </div>
      )}

      <section className="min-w-0">
        <div className="mb-4">
          <h2 className="text-2xl font-semibold">{t("plansTitle")}</h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("plansBody")}
          </p>
        </div>
        <div className="grid grid-cols-1 min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.data?.data.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              locale={locale}
              t={t}
              selected={selectedPlanCode === plan.code}
              onSelect={() => setSelectedPlanCode(plan.code)}
            />
          ))}
        </div>
        {selectedPlanCode && (
          <div className="mt-6 min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
            <h3 className="text-xl font-semibold">{t("checkoutTitle")}</h3>
            <p className="mt-1 text-base text-muted-foreground">
              {t("checkoutBody")}
            </p>
            <CheckoutForm
              businessId={activeBusinessId}
              planCode={selectedPlanCode}
              renewal={renewalMode}
            />
          </div>
        )}
        {plans.data?.data.length === 0 && (
          <div className="rounded-3xl border border-dashed p-6 text-base text-muted-foreground">
            {t("plansEmpty")}
          </div>
        )}
      </section>
    </main>
  );
}

function PlanCard({
  plan,
  locale,
  t,
  selected,
  onSelect,
}: {
  plan: Plan;
  locale: string;
  t: ReturnType<typeof useTranslations<"SubscriptionPage">>;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <article
      className={`flex min-w-0 flex-col gap-4 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm ${selected ? "border-primary ring-2 ring-primary/20" : ""}`}
    >
      <div>
        <h3 className="text-xl font-semibold break-words">{plan.name}</h3>
        <p className="mt-2 text-base text-muted-foreground">
          {plan.description}
        </p>
      </div>
      <p className="mt-auto text-3xl font-semibold">
        {formatMoney(plan, locale)}
        <span className="ml-1 text-base font-normal text-muted-foreground">
          {t(`intervals.${plan.interval}`)}
        </span>
      </p>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="touch-target-primary inline-flex items-center justify-center rounded-2xl bg-primary px-4 font-semibold text-primary-foreground transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
      >
        {selected ? t("checkoutSelected") : t("checkoutChoose")}
      </button>
    </article>
  );
}
