/* Admin online payments (Web PLAN 45.1), behind the admin session guard. */
import dynamic from "next/dynamic";
import { QueryProvider } from "@/components/providers/query-provider";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";

const AdminOnlinePayments = dynamic(
  () =>
    import("@/features/online-payments/components/admin-online-payments").then(
      (module) => module.AdminOnlinePayments,
    ),
  {
    loading: () => (
      <div aria-hidden="true" className="min-h-64 animate-pulse" />
    ),
  },
);

export default function AdminOnlinePaymentsPage() {
  return (
    <QueryProvider>
      <AdminRouteGuard>
        <AdminOnlinePayments />
      </AdminRouteGuard>
    </QueryProvider>
  );
}
