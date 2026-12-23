/*
 * The payment screen as a dialog, for the intercepted route in `tables/@modal`.
 * It takes the table from the browser address, for two reasons:
 *
 * - `next dev` (16.5.1) repeats the interception marker in the route's
 *   `params`, so the id arrives there as "(.)(.)(.)<id>" and every request for
 *   the table fails.
 * - Next.js keeps left routes mounted in the background, but a dialog is
 *   rendered under <body> and would stay on screen, together with its unsaved
 *   payments. On any other address nothing is rendered.
 */
"use client";

import { PaymentWorkspace } from "@/features/bills/components/payment-workspace";
import { usePathname } from "@/i18n/navigation";

export function PaymentDialogRoute() {
  const tableId = /^\/tables\/([^/]+)\/pay$/.exec(usePathname())?.[1];
  return tableId ? (
    <PaymentWorkspace tableId={tableId} variant="dialog" />
  ) : null;
}
