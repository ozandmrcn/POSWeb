/*
 * Live order tracking route (Web PLAN 22.2). The feature stays on the backend's
 * /v1/bills contract with the orderPhase filter; the public route is Orders.
 * Metadata is localized through the same messages namespace as the heading.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OrdersPageContent } from "@/features/orders/components/orders-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("OrdersPage");
  return {
    title: t("title"),
    description: t("body"),
  };
}

export default function OrdersPage() {
  return <OrdersPageContent />;
}
