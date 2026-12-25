/*
 * Analytics route (Web PLAN 16.4): the canonical home of the daily/range
 * report workspace. The feature and hook names stay on the backend's
 * /v1/reports/* contract; the public route and every user-facing label are
 * Analytics. Metadata is localized through the same messages namespace as
 * the page heading.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OverviewPageContent } from "@/features/reports/components/overview-page-content";
import { ReportsPageContent } from "@/features/reports/components/reports-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ReportsPage");
  return {
    title: t("title"),
    description: t("body"),
  };
}

export default function AnalyticsPage() {
  return <ReportsPageContent overview={<OverviewPageContent />} />;
}
