/*
 * Admin business detail page (Web PLAN 9.2).
 *
 * Server Component under the `(admin)` route group (`noindex, nofollow`).
 * Awaits the route `businessId` param and renders the guarded detail view.
 */
import { QueryProvider } from "@/components/providers/query-provider";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";
import dynamic from "next/dynamic";

const AdminBusinessDetailContent = dynamic(
  () =>
    import("@/features/admin/components/admin-business-detail-content").then(
      (module) => module.AdminBusinessDetailContent,
    ),
  {
    loading: () => (
      <div aria-hidden="true" className="min-h-64 animate-pulse" />
    ),
  },
);

export default async function AdminBusinessDetailPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;

  return (
    <QueryProvider>
      <AdminRouteGuard>
        <AdminBusinessDetailContent businessId={businessId} />
      </AdminRouteGuard>
    </QueryProvider>
  );
}
