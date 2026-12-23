/*
 * Reports history route (Web PLAN 16.5): the canonical home of chronological
 * closed-bill/receipt/audit history, reclaiming the legacy /reports path that
 * PLAN 16.4 redirected to /analytics. Metadata is localized through the same
 * messages namespace as the page heading.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReportsHistoryPageContent } from "@/features/reports/components/reports-history-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ReportsHistoryPage");
  return {
    title: t("title"),
    description: t("body"),
  };
}

export default function ReportsHistoryPage() {
  return <ReportsHistoryPageContent />;
}
