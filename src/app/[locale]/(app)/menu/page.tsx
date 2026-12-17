/*
 * Menu management page (Web PLAN 6.1).
 * Categories and products CRUD (OWNER/CASHIER write, WAITER read),
 * active/inactive, filters, cursor pagination,
 * money input in lira converted to integer kurus without float errors.
 */
import { MenuPageContent } from "@/features/menu/components/menu-page-content";

export const instant = false;

export default async function MenuPage() {
  return <MenuPageContent />;
}
