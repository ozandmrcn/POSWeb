/* Protected design-token reference route (Web PLAN 9.6). */
import { DesignTokensContent } from "@/app/[locale]/tokens/page";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

export default function AdminDesignTokensPage() {
  return (
    <AdminRouteGuard>
      <DesignTokensContent />
    </AdminRouteGuard>
  );
}
