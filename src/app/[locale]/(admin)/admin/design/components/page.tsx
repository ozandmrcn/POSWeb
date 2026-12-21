/* Protected shared-component reference route (Web PLAN 9.6). */
import { ComponentsContent } from "@/app/[locale]/components/page";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

export default function AdminDesignComponentsPage() {
  return (
    <AdminRouteGuard>
      <ComponentsContent />
    </AdminRouteGuard>
  );
}
