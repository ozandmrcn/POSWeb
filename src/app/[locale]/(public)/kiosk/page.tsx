/* The kiosk tablet (Web PLAN 43.1). No staff session is involved. */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { KioskPageContent } from "@/features/kiosk/components/kiosk-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Kiosk");
  return { title: t("title"), robots: { index: false } };
}

export default function KioskPage() {
  return (
    <QueryProvider>
      <KioskPageContent />
    </QueryProvider>
  );
}
