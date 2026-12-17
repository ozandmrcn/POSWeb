/*
 * Staff management workspace route (Web PLAN 7.1). OWNER can list staff
 * members (including inactive), invite staff, deactivate/reactivate members,
 * and change roles between CASHIER and WAITER.
 */
import { StaffPageContent } from "@/features/staff/components/staff-page-content";

export const instant = false;

export default function StaffPage() {
  return <StaffPageContent />;
}
