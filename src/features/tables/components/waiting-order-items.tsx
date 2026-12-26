/*
 * Orders of this table or sale that wait for approval. They are shown apart
 * from the bill lines and are not part of the total until accepted.
 */
"use client";

import { useTranslations } from "next-intl";
import { Clock } from "lucide-react";
import { useListTableRequests } from "@/features/requests/hooks/use-list-table-requests";

export function WaitingOrderItems({
  businessId,
  tableId,
  billId,
}: {
  businessId: string;
  /** Null for a sale without a table, which is found by its bill. */
  tableId: string | null;
  billId: string | null;
}) {
  const t = useTranslations("OrderEntryPage");
  const requests = useListTableRequests({
    businessId,
    enabled: Boolean(tableId ?? billId),
    status: "PENDING",
    type: "ADD_ITEMS",
    ...(tableId ? { tableId } : { billId: billId ?? undefined }),
  });
  const items = (requests.data?.data ?? []).flatMap((request) =>
    (request.items ?? []).map((item, index) => ({
      key: `${request.id}-${index}`,
      item,
    })),
  );
  if (items.length === 0) return null;

  return (
    <section
      aria-label={t("waitingTitle")}
      className="mb-2 rounded-2xl border border-dashed p-3"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Clock aria-hidden="true" className="size-4" />
        {t("waitingTitle")}
      </h3>
      <ul className="mt-1">
        {items.map(({ key, item }) => (
          <li key={key} className="text-base break-words text-muted-foreground">
            {item.quantity}× {item.productName}
            {item.note ? ` (${item.note})` : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}
