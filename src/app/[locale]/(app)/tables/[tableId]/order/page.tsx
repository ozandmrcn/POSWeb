/*
 * Dedicated table order entry route (Web PLAN 16.9). Awaits the `tableId`
 * route param and renders the order entry content: the table's open bill
 * plus the product catalog. Payments and closing stay in the bill workspace
 * reached through an explicit action. The `(app)` layout supplies the
 * authenticated guard and TanStack Query provider.
 */
import { OrderEntryPageContent } from "@/features/tables/components/order-entry-page-content";

export const instant = false;

export default async function TableOrderEntryPage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await params;
  return <OrderEntryPageContent tableId={tableId} />;
}
