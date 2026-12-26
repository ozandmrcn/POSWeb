/* Online payments of the business, for its owner (Web PLAN 45.2). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BalancesPageContent } from "@/features/online-payments/components/balances-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Balances");
  return { title: t("title") };
}

export default function BalancesPage() {
  return <BalancesPageContent />;
}
