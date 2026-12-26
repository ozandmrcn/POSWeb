/* Menu design route (Web PLAN 38.2). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MenuDesignEditor } from "@/features/qr-menus/components/menu-design-editor";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MenuDesign");
  return { title: t("title") };
}

export default async function MenuDesignPage({
  params,
}: {
  params: Promise<{ qrMenuId: string }>;
}) {
  const { qrMenuId } = await params;
  return <MenuDesignEditor qrMenuId={qrMenuId} />;
}
