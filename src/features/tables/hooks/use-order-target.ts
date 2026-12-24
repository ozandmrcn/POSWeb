/*
 * Loads the table and the open bill behind an order target. Table bills are
 * found through the table, sales through their own id; both hooks are always
 * called and only the one that applies is enabled.
 */
"use client";

import { useTranslations } from "next-intl";
import { useGetBill } from "@/features/bills/hooks/use-get-bill";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import type { Bill, Table } from "@/lib/api/types";
import { saleName, saleTypeOf, type OrderTarget } from "../order-target";
import { useGetTable } from "./use-get-table";
import { useJoinedTableName } from "./use-joined-table-name";

export interface OrderTargetData {
  /** Null for sales without a table. */
  table: Table | null;
  /** The open bill; null when there is none (yet or any more). */
  bill: Bill | null;
  name: string;
  /** When the bill was received (epoch ms), for its running duration. */
  asOf: number;
  isReady: boolean;
  isError: boolean;
}

export function useOrderTarget(
  target: OrderTarget,
  { businessId, enabled }: { businessId: string | null; enabled: boolean },
): OrderTargetData {
  const t = useTranslations("TablesPage");
  const tableId = target.kind === "table" ? target.tableId : undefined;
  const table = useGetTable(tableId, { businessId, enabled });
  const joinedName = useJoinedTableName(table.data, businessId);
  const tableBills = useListBills({
    businessId,
    enabled: enabled && Boolean(tableId),
    status: "OPEN",
    tableId,
    limit: 1,
  });
  const sale = useGetBill(target.kind === "sale" ? target.billId : null, {
    businessId,
    enabled,
  });

  if (target.kind === "table")
    return {
      table: table.data ?? null,
      bill: tableBills.data?.data[0] ?? null,
      name: joinedName ?? table.data?.name ?? "",
      asOf: tableBills.dataUpdatedAt,
      isReady: Boolean(table.data && tableBills.data),
      isError: table.isError || tableBills.isError,
    };
  if (target.kind === "newSale")
    return {
      table: null,
      bill: null,
      name: t(`saleType.${target.billType}`),
      asOf: 0,
      isReady: true,
      isError: false,
    };
  return {
    table: null,
    bill: sale.data?.status === "OPEN" ? sale.data : null,
    name: sale.data
      ? saleName(sale.data, t(`saleType.${saleTypeOf(sale.data)}`))
      : "",
    asOf: sale.dataUpdatedAt,
    isReady: Boolean(sale.data),
    isError: sale.isError,
  };
}
