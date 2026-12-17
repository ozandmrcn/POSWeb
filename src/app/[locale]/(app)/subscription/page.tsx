/*
 * Subscription workspace route (Web PLAN 4.1). The client component owns
 * authenticated queries and renders the OS-style subscription surface.
 */
import { SubscriptionPageContent } from "@/features/billing/components/subscription-page-content";

export const instant = false;

export default function SubscriptionPage() {
  return <SubscriptionPageContent />;
}
