/*
 * Prints one receipt snapshot, once, after the caller sets `receipt` in an
 * explicit user action.
 */
"use client";

import { useLocale, useTranslations } from "next-intl";
import { TextPrintSheet } from "@/components/text-print-sheet";
import type { Receipt } from "@/lib/api/types";
import { receiptText } from "../receipt-text";

export function ReceiptPrintSheet({ receipt }: { receipt: Receipt | null }) {
  const t = useTranslations("BillsPage");
  const locale = useLocale();
  if (!receipt) return null;
  return (
    <TextPrintSheet
      job={receipt}
      text={receiptText(receipt, locale, {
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
        online: t("online"),
        nonFiscal: t("receiptNonFiscal"),
      })}
    />
  );
}
