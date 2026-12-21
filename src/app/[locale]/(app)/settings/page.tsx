/* Device-local POS preferences route (Web PLAN 12.5). */
import { LocalSettingsPage } from "@/features/settings/components/local-settings-page";

export const instant = false;

export default function SettingsPage() {
  return <LocalSettingsPage />;
}
