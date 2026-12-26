/* Kiosk management (Web PLAN 43.1). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KiosksPageContent } from "@/features/customer-orders/components/kiosks-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Kiosks");
  return { title: t("title") };
}

export default function KiosksPage() {
  return <KiosksPageContent />;
}
