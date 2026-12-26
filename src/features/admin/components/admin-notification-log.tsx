/*
 * What a business was notified about, with who read or removed each notice.
 * Read-only: the admin never changes anyone's list.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BellRing } from "lucide-react";
import { DateInput } from "@/components/date-input";
import { Button } from "@/components/ui/button";
import type { NotificationType } from "@/features/notifications/types";
import type { ApiClient } from "@/lib/api/client";
import type { SessionManager } from "@/lib/session/session";
import {
  useAdminBusinessNotifications,
  type AdminNotificationFilters,
} from "../hooks/use-admin-business-notifications";

const TYPES: NotificationType[] = [
  "ORDER_NEW",
  "ORDER_PHASE",
  "TABLE_REQUEST",
  "MESSAGE",
];

const FIELD =
  "mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-base";

export function AdminNotificationLog({
  businessId,
  client,
  manager,
}: {
  businessId: string;
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminBusinesses.log");
  const locale = useLocale();
  const [filters, setFilters] = useState<AdminNotificationFilters>({
    from: "",
    to: "",
    type: "",
  });
  const log = useAdminBusinessNotifications(businessId, filters, {
    client,
    manager,
  });
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short",
  });
  const set = (patch: Partial<AdminNotificationFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));

  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground sm:p-6">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <BellRing aria-hidden="true" className="size-5 text-primary" />
        {t("title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("description")}</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="admin-log-from" className="block text-sm font-medium">
            {t("from")}
          </label>
          <DateInput
            id="admin-log-from"
            label={t("from")}
            value={filters.from}
            onValueChange={(value) => set({ from: value })}
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor="admin-log-to" className="block text-sm font-medium">
            {t("to")}
          </label>
          <DateInput
            id="admin-log-to"
            label={t("to")}
            value={filters.to}
            onValueChange={(value) => set({ to: value })}
            className={FIELD}
          />
        </div>
        <label className="block text-sm font-medium">
          {t("type")}
          <select
            value={filters.type}
            onChange={(event) =>
              set({ type: event.target.value as NotificationType | "" })
            }
            className={FIELD}
          >
            <option value="">{t("allTypes")}</option>
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`types.${type}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {log.isLoading && (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          {t("loading")}
        </p>
      )}
      {log.isError && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {t("error")}
        </p>
      )}
      {log.data?.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">{t("empty")}</p>
      )}
      <ul className="mt-4 divide-y">
        {(log.data ?? []).map((item) => (
          <li key={item.id} className="min-w-0 py-3">
            <p className="font-medium break-words">
              {t(`types.${item.type}`)}
              {item.title ? `: ${item.title}` : ""}
            </p>
            <p className="text-sm break-words text-muted-foreground">
              {[
                when.format(new Date(item.createdAt)),
                item.actorUserName,
                item.body,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="text-sm break-words text-muted-foreground">
              {t("receipts", {
                read: item.receipts.filter((receipt) => receipt.readAt).length,
                removed: item.receipts.filter((receipt) => receipt.dismissedAt)
                  .length,
              })}
              {item.receipts.length > 0 &&
                `: ${item.receipts
                  .map((receipt) => receipt.userName)
                  .filter(Boolean)
                  .join(", ")}`}
            </p>
          </li>
        ))}
      </ul>
      {log.hasNextPage && (
        <Button
          type="button"
          variant="outline"
          className="mt-3 min-h-11"
          disabled={log.isFetchingNextPage}
          onClick={() => void log.fetchNextPage()}
        >
          {t("loadMore")}
        </Button>
      )}
    </section>
  );
}
