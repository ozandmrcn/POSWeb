/*
 * Staff work center route (Web PLAN 12.3). The backend exposes profile and
 * session context, but no shift, assignment or sales-summary resource, so this
 * screen only presents server-owned identity plus links to real POS tools.
 */
import { StaffWorkspace } from "@/features/staff/components/staff-workspace";

export default function StaffWorkspacePage() {
  return <StaffWorkspace />;
}
