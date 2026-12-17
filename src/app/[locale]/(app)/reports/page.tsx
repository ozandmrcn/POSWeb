/*
 * Reports workspace (Web PLAN 8.1). The client component owns the
 * authenticated report queries and renders the daily/range report screen.
 */
import { ReportsPageContent } from "@/features/reports/components/reports-page-content";

export const instant = false;

export default function ReportsPage() {
  return <ReportsPageContent />;
}
