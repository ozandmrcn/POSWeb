/*
 * Title, text and target of one stored notification, in the reader's language
 * (`Notifications` keys). Unknown values fall back to a general sentence, so a
 * newer backend never shows a raw code.
 */
import { orderListPath } from "@/features/orders/get-order-detail-path";
import { isTableNumber } from "@/features/orders/table-title";
import type { UserNotification } from "./types";

type Translate = (key: string, values?: Record<string, string>) => string;

const PHASES = new Set(["OPEN_ORDER", "PREPARING", "READY", "SERVED"]);
const STATUSES = new Set([
  "PENDING",
  "ACCEPTED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
  "EXPIRED",
]);

export function describeNotification(
  record: UserNotification,
  t: Translate,
  /** Null while the table names are unknown or for a sale without a table. */
  tableName: string | null,
): { title: string; body: string; href?: string } {
  if (record.type === "MESSAGE") {
    return {
      title: record.title ?? t("message"),
      body: [record.body, record.actorUserName].filter(Boolean).join(" · "),
    };
  }

  const place = record.tableId
    ? tableName
      ? isTableNumber(tableName)
        ? t("numberedTable", { name: tableName })
        : tableName
      : t("table")
    : t("sale");
  const body = [place, record.actorUserName].filter(Boolean).join(" · ");

  if (record.type === "TABLE_REQUEST") {
    if (record.callReason) {
      return {
        title:
          record.requestStatus === "EXPIRED"
            ? t("call.expired")
            : t(`call.${record.callReason}`),
        body: place,
        href: "/requests?view=calls",
      };
    }
    const status = record.requestStatus ?? "PENDING";
    return {
      title: t(`request.${STATUSES.has(status) ? status : "PENDING"}`),
      body,
      href: "/requests",
    };
  }

  const href = record.billId ? orderListPath(record.billId) : "/orders";
  if (record.type === "ORDER_NEW") return { title: t("newOrder"), body, href };
  return {
    title:
      record.phase && PHASES.has(record.phase)
        ? t(`phase.${record.phase}`)
        : t("orderChanged"),
    body,
    href,
  };
}
