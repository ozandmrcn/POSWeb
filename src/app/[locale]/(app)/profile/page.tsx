/*
 * Profile workspace (Web PLAN 7.3). Shows the current user's profile with
 * display name, avatar upload/delete, default avatar selection from the shared
 * library, AI avatar preview and confirm. Uses /v1/owner/profile for OWNER
 * and /v1/staff/profile for CASHIER/WAITER.
 */
import { ProfilePageContent } from "@/features/profile/components/profile-page-content";

export const instant = false;

export default function ProfilePage() {
  return <ProfilePageContent />;
}
