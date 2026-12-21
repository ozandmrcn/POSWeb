/*
 * Admin command-center route (Web PLAN 9R.1).
 *
 * The route keeps the admin QueryProvider and session guard scoped to the
 * protected admin surface. The interactive dashboard is lazy-loaded so the
 * public and POS bundles do not receive admin-only code.
 */
import dynamic from "next/dynamic";
import { QueryProvider } from "@/components/providers/query-provider";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

const AdminOverviewPageContent = dynamic(
  () =>
    import("@/features/admin/components/admin-overview-page-content").then(
      (module) => module.AdminOverviewPageContent,
    ),
  {
    loading: () => (
      <div aria-hidden="true" className="min-h-64 animate-pulse" />
    ),
  },
);

export default function AdminOverviewPage() {
  return (
    <QueryProvider>
      <AdminRouteGuard>
        <AdminOverviewPageContent />
      </AdminRouteGuard>
    </QueryProvider>
  );
}
