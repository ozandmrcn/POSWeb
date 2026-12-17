/*
 * Tables workspace route (Web PLAN 5.1). The client feature owns the
 * authenticated table/bill queries and POS interactions.
 */
import { TablesPageContent } from "@/features/tables/components/tables-page-content";

export const instant = false;

export default function TablesPage() {
  return <TablesPageContent />;
}
