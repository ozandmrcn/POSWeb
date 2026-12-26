/* The pickup screen of a business. */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { PickupScreen } from "@/features/kiosk/components/pickup-screen";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pickup");
  return { title: t("title"), robots: { index: false } };
}

export default async function PickupPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return (
    <QueryProvider>
      <PickupScreen code={code} />
    </QueryProvider>
  );
}
