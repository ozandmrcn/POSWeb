/* Printed table codes (Web PLAN 41.1). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TableCodesPageContent } from "@/features/customer-orders/components/table-codes-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TableCodes");
  return { title: t("title") };
}

export default function TableCodesPage() {
  return <TableCodesPageContent />;
}
