/*
 * Hosted payment surface (Web PLAN 4.2). iyzico owns the returned HTML; the
 * application only mounts it after a successful backend initialization. The
 * session lives in TanStack Query memory and is intentionally not persisted or
 * placed in the URL.
 */
"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Link } from "@/i18n/navigation";
import { useMe } from "@/features/auth/hooks/use-me";
import { useOwnedBusiness } from "@/features/businesses/hooks/use-owned-business";
import { useSessionState } from "@/lib/session/use-session-state";
import { useCheckoutSession } from "../hooks/use-checkout-session";
import { parsePaymentReturnStatus } from "../payment-return";

function HostedCheckoutForm({ html }: { html: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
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
    return () => host.replaceChildren();
  }, [html]);

  return <div ref={hostRef} className="min-h-80 min-w-0 overflow-x-auto" />;
}

export function PaymentPageContent() {
  const t = useTranslations("PaymentPage");
  const tSubscription = useTranslations("SubscriptionPage");
  const searchParams = useSearchParams();
  const rawStatus = searchParams.get("status");
  const returnStatus = parsePaymentReturnStatus(rawStatus);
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
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
  }

  if (returnStatus) {
    if (business.isLoading) {
      return <PosOsLoader label={t("refreshingStatus")} fullScreen={false} />;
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
      <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <header>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("returnEyebrow")}
          </p>
          <h1 className="mt-2 break-words text-3xl font-semibold">
            {t(`return.${returnStatus}.title`)}
          </h1>
        </header>
        <Banner
          variant="info"
          title={t(`return.${returnStatus}.title`)}
          description={t(`return.${returnStatus}.body`)}
        />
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
                date: new Intl.DateTimeFormat(undefined, {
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
      </main>
    );
  }

  if (!checkout.data) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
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
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 break-words text-3xl font-semibold">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>
      <section className="min-w-0 rounded-3xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
        <HostedCheckoutForm html={checkout.data.checkoutFormContent} />
      </section>
    </main>
  );
}
