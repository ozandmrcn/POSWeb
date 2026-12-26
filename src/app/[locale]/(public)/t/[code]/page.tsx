/*
 * A table's printed code. The address is printed on paper and never changes.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { TablePageContent } from "@/features/guest/components/table-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Guest");
  return { title: t("tableTitle"), robots: { index: false } };
}

export default async function TableCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return (
    <QueryProvider>
      <TablePageContent code={code} />
    </QueryProvider>
  );
}
