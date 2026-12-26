/*
 * Public QR menu route (Web PLAN 13.12). No session restore or POS guard is
 * mounted here; the page reads only the unauthenticated public menu endpoint.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { MenuWaiterCall } from "@/features/guest/components/menu-waiter-call";
import { readMenuById } from "@/features/public-menu/server";
import type { PublicQrMenuResponse } from "@/lib/api/types";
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
  const menu = await readMenuById(qrMenuId);
  // A listed menu has one address for search engines: the readable one.
  const path =
    menu?.business?.slug && menu.slug
      ? `/menus/${menu.business.slug}/${menu.slug}`
      : `/qr-menu/${qrMenuId}`;
  return {
    title: menu
      ? [menu.business?.name, menu.name].filter(Boolean).join(" · ")
      : t("metadataTitle"),
    description: t("metadataDescription"),
    robots: { index: menu?.indexable !== false, follow: true },
    alternates: {
      canonical: `/${locale}${path}`,
      languages: {
        en: `/en${path}`,
        tr: `/tr${path}`,
        "x-default": `/en${path}`,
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
  const initial = await readMenuById(qrMenuId);
  return (
    <QueryProvider>
      <MenuWaiterCall qrMenuId={qrMenuId} />
      <PublicQrMenuPageContent
        qrMenuId={qrMenuId}
        initialData={
          (initial as unknown as PublicQrMenuResponse | null) ?? undefined
        }
      />
    </QueryProvider>
  );
}
