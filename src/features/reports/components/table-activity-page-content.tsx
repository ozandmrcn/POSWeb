/*
 * Table activity (backend 18.3): who moved, transferred, linked or separated
 * which tables, and when. Days are business days, so the filters are turned
 * into instants in the business timezone. OWNER/CASHIER reach the route; an
 * owner can still withhold `TABLE_ACTIVITY_READ`, which ends in a `403` state.
 */
"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { DateInput } from "@/components/date-input";
import { EmptyState } from "@/components/empty-state";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/auth/hooks/use-me";
import { describeActivityTables } from "@/features/tables/activity-tables";
import { useListTableActivity } from "@/features/tables/hooks/use-list-table-activity";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import { useTableLabels } from "@/features/tables/hooks/use-table-labels";
import { ApiError } from "@/lib/api/client";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  businessDayBounds,
} from "@/lib/dates/business-date";
import { useSessionState } from "@/lib/session/use-session-state";
import { ReportsTabs } from "./reports-tabs";

const PAGE_LIMIT = 50;
const fieldClassName =
  "mt-1 min-h-12 w-full min-w-0 rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function TableActivityPageContent() {
  const t = useTranslations("TableActivityPage");
  const locale = useLocale();
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tableId, setTableId] = useState("");

  const reversed = from !== "" && to !== "" && from > to;
  const tables = useListTables({
    businessId,
    enabled: Boolean(businessId),
    limit: "all",
  });
  const activity = useListTableActivity({
    businessId,
    from: businessDayBounds(from)?.start,
    to: businessDayBounds(to)?.end,
    tableId: tableId || undefined,
    limit: PAGE_LIMIT,
    enabled: !reversed,
  });

  const tableRows = useMemo(() => tables.data?.data ?? [], [tables.data?.data]);
  // The filter names the area a table is in now; an entry never does.
  const { labels } = useTableLabels(tableRows, businessId);
  const tableNames = useMemo(
    () => new Map(tableRows.map((table) => [table.id, table.name])),
    [tableRows],
  );
  const entries = activity.data?.pages.flatMap((page) => page.data) ?? [];
  const denied =
    activity.error instanceof ApiError && activity.error.status === 403;

  let content;
  if (reversed) content = <Banner variant="warning" title={t("reversed")} />;
  else if (activity.isError && entries.length === 0)
    content = (
      <Banner
        variant={denied ? "warning" : "error"}
        title={denied ? t("denied") : t("error")}
      >
        {!denied && (
          <Button type="button" onClick={() => void activity.refetch()}>
            {t("retry")}
          </Button>
        )}
      </Banner>
    );
  else if (activity.isPending)
    content = (
      <PosOsLoader label={t("loading")} inline className="min-h-[50dvh]" />
    );
  else if (entries.length === 0)
    content = (
      <EmptyState
        icon={ArrowLeftRight}
        title={t("emptyTitle")}
        description={t("emptyBody")}
      />
    );
  else
    content = (
      <>
        <ul className="grid gap-2">
          {entries.map((entry) => {
            const actor: unknown = entry.actorUserName;
            const label = `action.${entry.action}` as const;
            return (
              <li
                key={entry.id}
                data-table-activity={entry.action}
                className="flex min-w-0 flex-col gap-1 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">
                    {/* A newer backend may add actions this build cannot name. */}
                    {t.has(label) ? t(label) : entry.action}
                  </p>
                  <p className="text-base font-semibold break-words">
                    {describeActivityTables(entry, tableNames) ??
                      t("unknownTable")}
                  </p>
                </div>
                <p className="min-w-0 text-sm text-muted-foreground sm:shrink-0 sm:text-right">
                  <span className="block font-medium break-words text-foreground">
                    {typeof actor === "string" && actor
                      ? actor
                      : t("unknownActor")}
                  </span>
                  <time dateTime={entry.createdAt}>
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: DEFAULT_BUSINESS_TIMEZONE,
                    }).format(new Date(entry.createdAt))}
                  </time>
                </p>
              </li>
            );
          })}
        </ul>
        {activity.isFetchNextPageError && (
          <Banner variant="error" title={t("error")} className="mt-3" />
        )}
        {activity.hasNextPage && (
          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={activity.isFetchingNextPage}
              onClick={() => void activity.fetchNextPage()}
            >
              {activity.isFetchingNextPage ? t("loadingMore") : t("loadMore")}
            </Button>
          </div>
        )}
      </>
    );

  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 px-4 py-5 sm:px-6 sm:py-8">
      <ReportsTabs active="tableActivity" />
      <header>
        <h1 className="text-3xl leading-tight font-semibold break-words sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>
      <div className="my-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="min-w-0 text-sm font-medium">
          <label htmlFor="activity-from">{t("from")}</label>
          <DateInput
            id="activity-from"
            label={t("from")}
            value={from}
            max={to || undefined}
            onValueChange={setFrom}
            className={fieldClassName}
          />
        </div>
        <div className="min-w-0 text-sm font-medium">
          <label htmlFor="activity-to">{t("to")}</label>
          <DateInput
            id="activity-to"
            label={t("to")}
            value={to}
            min={from || undefined}
            onValueChange={setTo}
            className={fieldClassName}
          />
        </div>
        <label className="block min-w-0 text-sm font-medium">
          {t("table")}
          <select
            value={tableId}
            onChange={(event) => setTableId(event.target.value)}
            className={fieldClassName}
          >
            <option value="">{t("allTables")}</option>
            {tableRows.map((table) => (
              <option key={table.id} value={table.id}>
                {labels.get(table.id) ?? table.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section aria-label={t("title")}>{content}</section>
    </main>
  );
}
