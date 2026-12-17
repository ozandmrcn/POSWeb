/*
 * Admin business list page (Web PLAN 9.2).
 *
 * Server Component under the `(admin)` route group (which sets
 * `robots: noindex, nofollow` at layout level). Scopes `QueryProvider`
 * to the admin surface and guards access with `AdminRouteGuard`.
 */
import { QueryProvider } from "@/components/providers/query-provider";
import { AdminBusinessesPageContent } from "@/features/admin/components/admin-businesses-page-content";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

export default function AdminBusinessesPage() {
  return (
    <QueryProvider>
      <AdminRouteGuard>
        <AdminBusinessesPageContent />
      </AdminRouteGuard>
    </QueryProvider>
  );
}
