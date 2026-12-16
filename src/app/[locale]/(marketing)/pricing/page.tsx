"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";

type Plan = { id: string; name: string; price: number; currency: string };

/*
 * Pricing page (PLAN items 2.3 and 2.6). Reads the public plan list from the
 * backend and renders money from integer kurus in the currency the API
 * returns. Loading, error and empty states are handled explicitly. Item 2.6
 * only restyles the states and plan cards with the brand tokens (card
 * surface, display price in the primary color); the fetch and formatting
 * behavior is unchanged.
 */
export default function PricingPage() {
  const t = useTranslations("PricingPage");
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const api = process.env.NEXT_PUBLIC_API_URL ?? "";
    fetch(`${api}/v1/billing/plans`)
      .then((res) => {
        if (!res.ok) throw new Error("failed");
        return res.json();
      })
      .then((data: Plan[]) => setPlans(data))
      .catch(() => setError(true));
  }, []);

  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className="text-4xl font-semibold break-words">{t("title")}</h1>
      {error && (
        <div className="mt-6 max-w-2xl">
          <Banner variant="error" title={t("error")} />
        </div>
      )}
      {plans === null && !error && (
        <div className="mt-6 max-w-2xl">
          <PosOsLoader label={t("loading")} fullScreen={false} />
        </div>
      )}
      {plans !== null && plans.length === 0 && (
        <p className="mt-6 max-w-2xl rounded-2xl border border-dashed bg-accent/60 p-6 text-base text-accent-foreground">
          {t("empty")}
        </p>
      )}
      {plans !== null && plans.length > 0 && (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <li
              key={plan.id}
              className="min-w-0 rounded-2xl border bg-card p-6 text-card-foreground"
            >
              <h2 className="text-xl font-semibold break-words">{plan.name}</h2>
              <p className="mt-3 text-3xl font-semibold text-primary">
                {new Intl.NumberFormat(undefined, {
                  style: "currency",
                  currency: plan.currency,
                }).format(plan.price / 100)}
                <span className="ml-2 text-base font-normal text-muted-foreground">
                  {t("perMonth")}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
