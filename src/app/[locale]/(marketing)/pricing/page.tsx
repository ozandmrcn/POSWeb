"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

type Plan = { id: string; name: string; price: number; currency: string };

/*
 * Pricing page (PLAN item 2.3). Reads the public plan list from the backend and
 * renders money from integer kurus in the currency the API returns. Loading,
 * error and empty states are handled explicitly.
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
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {error && <p className="mt-4 text-base text-destructive">{t("error")}</p>}
      {plans === null && !error && (
        <p className="mt-4 text-base">{t("loading")}</p>
      )}
      {plans !== null && plans.length === 0 && (
        <p className="mt-4 text-base">{t("empty")}</p>
      )}
      {plans !== null && plans.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {plans.map((plan) => (
            <li key={plan.id} className="rounded-md border p-4">
              <h2 className="text-lg font-medium">{plan.name}</h2>
              <p className="mt-2 text-2xl font-semibold">
                {new Intl.NumberFormat(undefined, {
                  style: "currency",
                  currency: plan.currency,
                }).format(plan.price / 100)}
                <span className="text-base font-normal text-muted-foreground">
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
