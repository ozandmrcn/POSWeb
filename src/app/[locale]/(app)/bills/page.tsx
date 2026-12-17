/*
 * Bill workspace route (Web PLAN 5.2). The client feature owns bill
 * selection, menu actions and server-authoritative bill mutations.
 */
import { BillsPageContent } from "@/features/bills/components/bills-page-content";

export const instant = false;

export default function BillsPage() {
  return <BillsPageContent />;
}
