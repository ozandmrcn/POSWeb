/*
 * Tables section layout. `modal` is a parallel slot: opening
 * `/tables/{id}/pay` from inside the section renders the payment screen as a
 * dialog over the current page, while a reload of the same address renders it
 * as a full page (`[tableId]/pay`). Every other address empties the slot.
 */
import type { ReactNode } from "react";
import { PaymentModalSlot } from "@/features/tables/components/payment-modal-slot";

export default function TablesLayout({
  children,
  modal,
}: {
  children: ReactNode;
  modal: ReactNode;
}) {
  return (
    <>
      {children}
      <PaymentModalSlot>{modal}</PaymentModalSlot>
    </>
  );
}
