/*
 * Hosted payment surface (Web PLAN 4.2). iyzico owns the returned HTML; the
 * application only mounts it after a successful backend initialization. The
 * session lives in TanStack Query memory and is intentionally not persisted or
 * placed in the URL.
 */
"use client";

import { useEffect, useRef } from "react";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Link } from "@/i18n/navigation";
import { useMe } from "@/features/auth/hooks/use-me";
import { useOwnedBusiness } from "@/features/businesses/hooks/use-owned-business";
import { useSessionState } from "@/lib/session/use-session-state";
import { useCheckoutSession } from "../hooks/use-checkout-session";
import { parsePaymentReturnStatus } from "../payment-return";

function HostedCheckoutForm({ html }: { html: string }) {
  const t = useTranslations("PaymentPage");
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    setReady(false);
    host.replaceChildren();
    const template = document.createElement("template");
    template.innerHTML = html;
    for (const script of template.content.querySelectorAll("script")) {
      const replacement = document.createElement("script");
      for (const attribute of script.attributes) {
        replacement.setAttribute(attribute.name, attribute.value);
      }
      replacement.text = script.textContent ?? "";
      script.replaceWith(replacement);
    }
    host.appendChild(template.content);
    const markReady = () => {
      if (
        host.querySelector(
          "iframe, form, button, [data-checkout-provider], [id*='iyzipay'], [id*='iyzico']",
        )
      ) {
        setReady(true);
      }
    };
    const observer = new MutationObserver(markReady);
    observer.observe(host, { childList: true, subtree: true });
    markReady();
    return () => {
      observer.disconnect();
      host.replaceChildren();
    };
  }, [html]);

  return (
    <div className="relative min-h-96 min-w-0">
      {!ready && (
        <div className="absolute inset-0 z-10 bg-card">
          <PosOsLoader
            label={t("waitingForPaymentForm")}
            inline
            className="min-h-full"
          />
        </div>
      )}
      <div
        ref={hostRef}
        aria-busy={!ready}
        className={`min-h-96 min-w-0 overflow-x-auto transition-opacity ${ready ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}

export function PaymentPageContent() {
  const t = useTranslations("PaymentPage");
  const tSubscription = useTranslations("SubscriptionPage");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const rawStatus = searchParams.get("status");
  const returnStatus = parsePaymentReturnStatus(rawStatus);

  useEffect(() => {
    if (!returnStatus && (locale === "en" || locale === "tr")) {
      document.cookie = `PAYMENT_LOCALE=${locale}; Path=/; Max-Age=3600; SameSite=Lax`;
    }
  }, [locale, returnStatus]);

  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const business = useOwnedBusiness({
    targetBusinessId: businessId,
    businessId,
    enabled: signedIn && Boolean(businessId) && Boolean(returnStatus),
  });
  const checkout = useCheckoutSession(businessId);

  if (!signedIn || me.isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (returnStatus) {
    if (business.isLoading) {
      return <PosOsLoader label={t("refreshingStatus")} />;
    }

    if (business.isError || !business.data) {
      return (
        <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
          <Banner
            variant="error"
            title={t("statusUnavailableTitle")}
            description={t("statusUnavailableBody")}
          />
          <Link
            href="/subscription"
            className="touch-target inline-flex w-fit items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            {t("backToSubscription")}
          </Link>
        </main>
      );
    }

    return (
      <main className="min-h-dvh w-full bg-background px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6">
          <section
            className={`rounded-3xl border p-6 shadow-sm sm:p-8 ${returnStatus === "success" ? "border-emerald-500/40 bg-emerald-500/10" : "border-destructive/40 bg-destructive/5"}`}
          >
            <div
              className={`grid size-16 place-items-center rounded-2xl ${returnStatus === "success" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-destructive/10 text-destructive"}`}
            >
              {returnStatus === "success" ? (
                <CheckCircle2 aria-hidden="true" className="size-9" />
              ) : (
                <CircleAlert aria-hidden="true" className="size-9" />
              )}
            </div>
            <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {t("returnEyebrow")}
            </p>
            <h1 className="mt-2 break-words text-3xl font-semibold">
              {t(`return.${returnStatus}.title`)}
            </h1>
            <p className="mt-3 max-w-prose text-base text-muted-foreground">
              {t(`return.${returnStatus}.body`)}
            </p>
          </section>
          <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {t("backendStatus")}
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {tSubscription(`statuses.${business.data.status}`)}
            </p>
            <p className="mt-2 text-base text-muted-foreground">
              {business.data.accessLevel === "FULL"
                ? t("accessFromBackend")
                : t("accessPending")}
            </p>
            {business.data.accessEndsAt && (
              <p className="mt-2 text-base text-muted-foreground">
                {t("accessEnds", {
                  date: new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium",
                  }).format(new Date(business.data.accessEndsAt)),
                })}
              </p>
            )}
          </section>
          <Link
            href="/subscription"
            className="touch-target inline-flex w-fit items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            {t("backToSubscription")}
          </Link>
        </div>
      </main>
    );
  }

  if (!checkout.data) {
    return (
      <main className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-8 sm:px-6">
        <div className="flex w-full max-w-3xl flex-col gap-6">
          <Banner
            variant="error"
            title={t("missingTitle")}
            description={t("missingBody")}
          />
          <Link
            href="/subscription"
            className="touch-target inline-flex w-fit items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            {t("backToSubscription")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh w-full bg-background pt-cutout px-cutout">
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl min-w-0 flex-col px-4 py-4 sm:px-6 sm:py-6">
        <div className="flex min-h-12 items-center justify-between gap-4 border-b pb-4 text-sm">
          <Link
            href="/subscription"
            className="touch-target inline-flex items-center font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            POS OS
          </Link>
          <span className="text-right font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {t("eyebrow")}
          </span>
        </div>
        <header className="py-8 sm:py-10">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 break-words text-3xl font-semibold sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-3 max-w-prose text-base text-muted-foreground">
            {t("body")}
          </p>
        </header>
        <section className="min-w-0 flex-1 border-y bg-card py-4 text-card-foreground sm:rounded-3xl sm:border sm:p-6 sm:shadow-sm">
          <HostedCheckoutForm html={checkout.data.checkoutFormContent} />
        </section>
      </div>
    </main>
  );
}
