/* Payment dialog over the floor map or the order screen (intercepted route). */
import { PaymentWorkspace } from "@/features/bills/components/payment-workspace";

export const instant = false;

export default async function TablePaymentPage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await params;
  return <PaymentWorkspace tableId={tableId} variant="dialog" />;
}
