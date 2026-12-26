/*
 * One order, also the address the payment provider returns to. The path never
 * changes.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { OrderPageContent } from "@/features/guest/components/order-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Guest");
  return { title: t("yourOrder"), robots: { index: false } };
}

export default async function OrderCodePage({
  params,
  searchParams,
}: {
  params: Promise<{ orderCode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orderCode } = await params;
  const { payment } = await searchParams;
  return (
    <QueryProvider>
      <OrderPageContent
        orderCode={orderCode}
        paymentHint={typeof payment === "string" ? payment : undefined}
      />
    </QueryProvider>
  );
}
