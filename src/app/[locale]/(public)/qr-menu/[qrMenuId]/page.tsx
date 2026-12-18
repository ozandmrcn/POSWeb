/*
 * Public QR menu route (Web PLAN 13.12). No session restore or POS guard is
 * mounted here; the page reads only the unauthenticated public menu endpoint.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { PublicQrMenuPageContent } from "@/features/qr-menus/components/public-qr-menu-page-content";

// The public id is runtime data from a printed QR code, so this dynamic page
// opts out of instant prerender validation while keeping the route indexable.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; qrMenuId: string }>;
}): Promise<Metadata> {
  const { locale, qrMenuId } = await params;
  const t = await getTranslations({ locale, namespace: "PublicQrMenuPage" });
  return {
    title: t("metadataTitle"),
    description: t("metadataDescription"),
    robots: { index: true, follow: true },
    alternates: {
      canonical: `/${locale}/qr-menu/${qrMenuId}`,
      languages: {
        en: `/en/qr-menu/${qrMenuId}`,
        tr: `/tr/qr-menu/${qrMenuId}`,
        "x-default": `/en/qr-menu/${qrMenuId}`,
      },
    },
  };
}

export default async function PublicQrMenuPage({
  params,
}: {
  params: Promise<{ qrMenuId: string }>;
}) {
  const { qrMenuId } = await params;
  return (
    <QueryProvider>
      <PublicQrMenuPageContent qrMenuId={qrMenuId} />
    </QueryProvider>
  );
}
