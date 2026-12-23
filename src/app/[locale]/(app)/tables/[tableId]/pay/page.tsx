/* Payment screen as a full page, after a reload or from a direct link. */
import { PaymentWorkspace } from "@/features/bills/components/payment-workspace";

export const instant = false;

export default async function TablePaymentPage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await params;
  return <PaymentWorkspace tableId={tableId} variant="page" />;
}
