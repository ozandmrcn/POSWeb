/* Work hours route (Web PLAN 37.4). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WorkPageContent } from "@/features/work/components/work-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Work");
  return { title: t("pageTitle") };
}

export default function WorkPage() {
  return <WorkPageContent />;
}
