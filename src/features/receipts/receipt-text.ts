/*
 * Plain-text layout of an immutable receipt snapshot for a 42-column printer.
 * It only arranges values the backend stored; it never calculates an amount.
 */
import type { Receipt } from "@/lib/api/types";

export function receiptText(
  receipt: Receipt,
  locale: string,
  labels: {
    billSummary: string;
    paymentSlip: string;
    receiptNumber: string;
    date: string;
    itemName: string;
    itemQuantity: string;
    itemUnitPrice: string;
    itemTotal: string;
    subtotal: string;
    discount: string;
    paid: string;
    changeDue: string;
    total: string;
    cash: string;
    card: string;
    mealVoucher: string;
    other: string;
    online?: string;
    nonFiscal: string;
  },
): string {
  const snapshot = receipt.snapshot;
  const width = 42;
  const divider = "-".repeat(width);
  const amount = (value: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value / 100);
  const truncate = (value: string, max: number) =>
    value.length > max ? `${value.slice(0, max - 1)}…` : value;
  const row = (label: string, value: string) =>
    `${truncate(label, width - value.length - 1).padEnd(width - value.length)}${value}`;
  const method = (
    value: NonNullable<Receipt["snapshot"]["payments"]>[number]["method"],
  ) => {
    if (value === "CASH") return labels.cash;
    if (value === "CARD") return labels.card;
    if (value === "MEAL_VOUCHER") return labels.mealVoucher;
    if ((value as string) === "ONLINE") return labels.online ?? labels.other;
    return labels.other;
  };
  const line = (item: NonNullable<Receipt["snapshot"]["lines"]>[number]) => {
    const name = truncate(item.productName, 14).padEnd(14);
    const quantity = String(item.quantity).padStart(4);
    const unit = amount(item.unitPriceKurus).padStart(10);
    const total = amount(item.lineTotalKurus).padStart(10);
    return `${name} ${quantity} ${unit} ${total}`;
  };
  const tableHeader = `${labels.itemName.padEnd(14)} ${labels.itemQuantity.padStart(4)} ${labels.itemUnitPrice.padStart(10)} ${labels.itemTotal.padStart(10)}`;
  const kind =
    receipt.kind === "BILL_SUMMARY" ? labels.billSummary : labels.paymentSlip;
  const lines = [
    "=".repeat(width),
    typeof snapshot.legalProfile?.legalName === "string"
      ? snapshot.legalProfile.legalName
      : null,
    row(labels.receiptNumber, String(receipt.receiptNo)),
    row(labels.date, new Date(snapshot.printedAt).toLocaleString(locale)),
    row(kind, snapshot.currency),
    divider,
    tableHeader,
    divider,
    ...(snapshot.lines ?? []).map(line),
    divider,
    row(labels.subtotal, amount(snapshot.subtotalKurus)),
    row(labels.discount, `-${amount(snapshot.discountTotalKurus)}`),
    row(labels.paid, amount(snapshot.paidTotalKurus)),
    ...(snapshot.changeDueKurus > 0
      ? [row(labels.changeDue, amount(snapshot.changeDueKurus))]
      : []),
    "=".repeat(width),
    row(labels.total, amount(snapshot.totalKurus)),
    divider,
    ...(snapshot.payments ?? [])
      .filter((payment) => payment.voidedAt === null)
      .map((payment) =>
        row(method(payment.method), amount(payment.amountKurus)),
      ),
    "=".repeat(width),
    labels.nonFiscal,
    "=".repeat(width),
  ].filter((line): line is string => Boolean(line));
  return lines.join("\n");
}
