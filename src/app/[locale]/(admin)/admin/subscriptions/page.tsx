/*
 * Admin subscriptions workspace.
 *
 * The route keeps the admin QueryProvider and session guard scoped to the
 * protected admin surface. The business selector and the subscription actions are
 * handled by the AdminSubscriptionsPageContent client component.
 */
import { QueryProvider } from "@/components/providers/query-provider";
import dynamic from "next/dynamic";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

const AdminSubscriptionsPageContent = dynamic(
  () =>
    import("@/features/admin/components/admin-subscriptions-page-content").then(
      (module) => module.AdminSubscriptionsPageContent,
    ),
  {
    loading: () => (
      <div aria-hidden="true" className="min-h-64 animate-pulse" />
    ),
  },
);

export default function AdminSubscriptionsPage() {
  return (
    <QueryProvider>
      <AdminRouteGuard>
        <AdminSubscriptionsPageContent />
      </AdminRouteGuard>
    </QueryProvider>
  );
}
