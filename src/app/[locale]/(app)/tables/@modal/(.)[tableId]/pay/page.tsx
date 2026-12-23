/* Payment dialog over the floor map or the order screen (intercepted route). */
import { PaymentDialogRoute } from "@/features/tables/components/payment-dialog-route";

export const instant = false;

export default async function TablePaymentPage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  // Only marks the page as per-request: its value is unreliable in `next dev`,
  // so the dialog reads the id from the address.
  await params;
  return <PaymentDialogRoute />;
}
