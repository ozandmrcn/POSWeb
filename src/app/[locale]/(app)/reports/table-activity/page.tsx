/* Table activity log, a tab of the Reports workspace (Web PLAN 17.2). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TableActivityPageContent } from "@/features/reports/components/table-activity-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TableActivityPage");
  return { title: t("title"), description: t("body") };
}

export default function TableActivityPage() {
  return <TableActivityPageContent />;
}
