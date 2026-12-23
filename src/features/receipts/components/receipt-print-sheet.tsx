/*
 * Prints one receipt snapshot. The caller sets `receipt` after an explicit
 * user action; the sheet then opens the browser print dialog once.
 *
 * The text is rendered directly under <body>: the print stylesheet hides
 * everything except this element, and inside the scrolling app shell or a
 * dialog it would be clipped to the visible area.
 */
"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import type { Receipt } from "@/lib/api/types";
import { receiptText } from "../receipt-text";

export function ReceiptPrintSheet({ receipt }: { receipt: Receipt | null }) {
  const t = useTranslations("BillsPage");
  const locale = useLocale();
  const printed = useRef<Receipt | null>(null);

  useEffect(() => {
    if (!receipt || printed.current === receipt) return;
    printed.current = receipt;
    window.print();
  }, [receipt]);

  if (!receipt) return null;
  return createPortal(
    <pre className="receipt-print-text" aria-hidden="true">
      {receiptText(receipt, locale, {
        billSummary: t("summaryTitle"),
        paymentSlip: t("receiptTitle"),
        receiptNumber: t("receiptNumberLabel"),
        date: t("receiptDate"),
        itemName: t("receiptItemName"),
        itemQuantity: t("receiptItemQuantity"),
        itemUnitPrice: t("receiptItemUnitPrice"),
        itemTotal: t("receiptItemTotal"),
        subtotal: t("receiptSubtotal"),
        discount: t("receiptDiscount"),
        paid: t("receiptPaid"),
        changeDue: t("receiptChangeDue"),
        total: t("receiptTotal"),
        cash: t("cash"),
        card: t("card"),
        mealVoucher: t("mealVoucher"),
        other: t("other"),
        nonFiscal: t("receiptNonFiscal"),
      })}
    </pre>,
    document.body,
  );
}
