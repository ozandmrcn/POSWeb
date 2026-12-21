/*
 * Admin user administration workspace (Web PLAN 9R.3).
 *
 * The route keeps the admin QueryProvider and session guard scoped to the
 * protected admin surface. The business selector and user management are
 * handled by the AdminUsersPageContent client component.
 */
import { QueryProvider } from "@/components/providers/query-provider";
import dynamic from "next/dynamic";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

const AdminUsersPageContent = dynamic(
  () =>
    import("@/features/admin/components/admin-users-page-content").then(
      (module) => module.AdminUsersPageContent,
    ),
  {
    loading: () => (
      <div aria-hidden="true" className="min-h-64 animate-pulse" />
    ),
  },
);

export default function AdminUsersPage() {
  return (
    <QueryProvider>
      <AdminRouteGuard>
        <AdminUsersPageContent />
      </AdminRouteGuard>
    </QueryProvider>
  );
}
