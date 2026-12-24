/*
 * Overview route (Web PLAN 16.6): the live operating view showing current
 * table occupancy and today's hourly sales progression. Metadata is
 * localized through the OverviewPage messages namespace.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OverviewPageContent } from "@/features/reports/components/overview-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("OverviewPage");
  return {
    title: t("title"),
    description: t("body"),
  };
}

export default function OverviewPage() {
  return (
    <main className="mx-auto w-full max-w-[100rem] min-w-0 px-4 py-5 sm:px-6 sm:py-7">
      <OverviewPageContent />
    </main>
  );
}
