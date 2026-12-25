/*
 * Permissions workspace route (Web PLAN 16.1). OWNER can configure role
 * permissions (MANAGER / CASHIER / WAITER), business working hours, and
 * per-staff-member permission overrides. PosRouteGuard gates /staff/* to
 * OWNER and the app shell shows the read-only banner for READ_ONLY access.
 */
import { Suspense } from "react";
import { PermissionsPageContent } from "@/features/permissions/components/permissions-page-content";

export const instant = false;

export default function PermissionsPage() {
  // The content reads ?role= from the address.
  return (
    <Suspense>
      <PermissionsPageContent />
    </Suspense>
  );
}
