/*
 * Admin business list page (Web PLAN 9.2).
 *
 * Server Component under the `(admin)` route group (which sets
 * `robots: noindex, nofollow` at layout level). Scopes `QueryProvider`
 * to the admin surface and guards access with `AdminRouteGuard`.
 */
import { QueryProvider } from "@/components/providers/query-provider";
import dynamic from "next/dynamic";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

const AdminBusinessesPageContent = dynamic(
  () =>
    import("@/features/admin/components/admin-businesses-page-content").then(
      (module) => module.AdminBusinessesPageContent,
    ),
  {
    loading: () => (
      <div aria-hidden="true" className="min-h-64 animate-pulse" />
    ),
  },
);

export default function AdminBusinessesPage() {
  return (
    <QueryProvider>
      <AdminRouteGuard>
        <AdminBusinessesPageContent />
      </AdminRouteGuard>
    </QueryProvider>
  );
}
