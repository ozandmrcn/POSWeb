/*
 * A menu at its readable address (backend Phase 40). Rendered on the server;
 * an old slug is redirected to the current one; unlisted menus are noindex.
 */
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { readMenuBySlugs } from "@/features/public-menu/server";
import type { PublicMenu } from "@/features/public-menu/types";
import { PublicQrMenuPageContent } from "@/features/qr-menus/components/public-qr-menu-page-content";
import type { PublicQrMenuResponse } from "@/lib/api/types";

export const instant = false;

type Params = Promise<{
  locale: string;
  businessSlug: string;
  menuSlug: string;
}>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale, businessSlug, menuSlug } = await params;
  const t = await getTranslations({ locale, namespace: "PublicQrMenuPage" });
  const menu = await readMenuBySlugs(businessSlug, menuSlug);
  if (!menu) return { title: t("notFoundTitle"), robots: { index: false } };
  const path = `/menus/${menu.business?.slug ?? businessSlug}/${menu.slug ?? menuSlug}`;
  const title = [menu.business?.name, menu.name].filter(Boolean).join(" · ");
  return {
    title,
    description: [t("metadataDescription"), menu.business?.city]
      .filter(Boolean)
      .join(" · "),
    robots: { index: menu.indexable !== false, follow: true },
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

/** schema.org Menu; `<` is escaped so the JSON cannot end the script tag. */
function structuredData(menu: PublicMenu): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Menu",
    name: menu.name,
    hasMenuSection: menu.categories.map((category) => ({
      "@type": "MenuSection",
      name: category.name,
      hasMenuItem: menu.items
        .filter((item) => item.categoryId === category.id)
        .map((item) => ({
          "@type": "MenuItem",
          name: item.name,
          ...(item.description && { description: item.description }),
          offers: {
            "@type": "Offer",
            price: (item.unitPriceKurus / 100).toFixed(2),
            priceCurrency: item.currency,
          },
        })),
    })),
  }).replace(/</g, "\\u003c");
}

export default async function ReadableMenuPage({ params }: { params: Params }) {
  const { locale, businessSlug, menuSlug } = await params;
  const menu = await readMenuBySlugs(businessSlug, menuSlug);
  if (!menu) notFound();
  const business = menu.business?.slug;
  if (
    business &&
    menu.slug &&
    (business !== businessSlug || menu.slug !== menuSlug)
  ) {
    permanentRedirect(`/${locale}/menus/${business}/${menu.slug}`);
  }
  return (
    <QueryProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData(menu) }}
      />
      <PublicQrMenuPageContent
        qrMenuId={menu.id}
        initialData={menu as unknown as PublicQrMenuResponse}
      />
    </QueryProvider>
  );
}
