/*
 * Admin business detail page (Web PLAN 9.2).
 *
 * Server Component under the `(admin)` route group (`noindex, nofollow`).
 * Awaits the route `businessId` param and renders the guarded detail view.
 */
import { QueryProvider } from "@/components/providers/query-provider";
import { AdminBusinessDetailContent } from "@/features/admin/components/admin-business-detail-content";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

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
