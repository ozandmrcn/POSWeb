/*
 * POS operating-system home route. The dashboard is intentionally separate
 * from operational data screens: it launches the product's first-party apps
 * and exposes device-level context such as time and connection state.
 */
import { PosOsHome } from "@/features/dashboard/components/pos-os-home";

export const instant = false;

export default function DashboardPage() {
  return <PosOsHome />;
}
