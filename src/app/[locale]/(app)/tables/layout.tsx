/*
 * Tables section layout. `modal` is a parallel slot: opening
 * `/tables/{id}/pay` from inside the section renders the payment screen as a
 * dialog over the current page, while a reload of the same address renders it
 * as a full page (`[tableId]/pay`). Every other address empties the slot.
 */
import type { ReactNode } from "react";

// The route guard above renders this layout only after the session is restored,
// so Next.js cannot check it for instant navigation. Same as the pages.
export const instant = false;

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
      {modal}
    </>
  );
}
