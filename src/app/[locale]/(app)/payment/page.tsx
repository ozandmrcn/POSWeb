/*
 * Hosted subscription payment route (Web PLAN 4.2). The route remains inside
 * the authenticated app group so it keeps the OS shell and TanStack Query
 * cache that carries the in-memory checkout session.
 */
import { PaymentPageContent } from "@/features/billing/components/payment-page-content";

export default function PaymentPage() {
  return <PaymentPageContent />;
}
