/*
 * Admin business list workspace (Web PLAN 9.2).
 *
 * Displays businesses from `GET /v1/admin/businesses` with status filter
 * pills and cursor-based "Load more" pagination. Uses `ResponsiveTable`
 * so phones render stacked cards (no horizontal overflow at 320px) and
 * tablet/desktop viewports render a real data table.
 */
"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/responsive-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { ApiClient } from "@/lib/api/client";
import type { AdminBusinessDto, AdminBusinessStatus } from "@/lib/api/types";
import type { SessionManager } from "@/lib/session/session";
import { useAdminBusinesses } from "../hooks/use-admin-businesses";
import { AdminBusinessStatusBadge } from "./admin-business-status-badge";

const BUSINESS_STATUSES: readonly AdminBusinessStatus[] = [
  "ACTIVE",
  "PENDING_PAYMENT",
  "PAST_DUE",
  "CANCELLED",
  "EXPIRED",
];

type StatusFilter = "ALL" | AdminBusinessStatus;

function extractNextCursor(
  meta: { nextCursor: unknown; hasMore: boolean } | undefined,
): string | null {
  if (!meta?.hasMore) return null;
  return typeof meta.nextCursor === "string" && meta.nextCursor.length > 0
    ? meta.nextCursor
    : null;
}

export function AdminBusinessesPageContent({
  client,
  manager,
}: {
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminBusinesses");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [previousRows, setPreviousRows] = useState<AdminBusinessDto[]>([]);

  const query = useAdminBusinesses({
    client,
    manager,
    status: statusFilter === "ALL" ? undefined : statusFilter,
    cursor,
    limit: 20,
  });

  const currentPageRows = query.data?.data ?? [];
  const rows = [...previousRows, ...currentPageRows];
  const nextCursor = extractNextCursor(query.data?.meta);

  const handleFilterChange = (nextFilter: StatusFilter) => {
    if (nextFilter === statusFilter) return;
    setStatusFilter(nextFilter);
    setCursor(undefined);
    setPreviousRows([]);
  };

  const handleLoadMore = () => {
    if (!nextCursor || query.isFetching) return;
    setPreviousRows(rows);
    setCursor(nextCursor);
  };

  const columns: ResponsiveColumn<AdminBusinessDto>[] = [
    {
      id: "name",
      header: t("list.columns.name"),
      cell: (row) => (
        <Link
          href={`/admin/businesses/${row.businessId}`}
          className="touch-target inline-flex items-center font-medium text-primary underline-offset-4 hover:underline"
        >
          {row.businessName}
        </Link>
      ),
    },
    {
      id: "status",
      header: t("list.columns.status"),
      cell: (row) => (
        <AdminBusinessStatusBadge status={row.status} closedAt={row.closedAt} />
      ),
    },
    {
      id: "members",
      header: t("list.columns.members"),
      numeric: true,
      cell: (row) => {
        const total = row.members.length;
        const active = row.members.filter((m) => m.isActive).length;
        return t("list.membersSummary", { active, total });
      },
    },
    {
      id: "actions",
      header: t("list.columns.actions"),
      numeric: true,
      cell: (row) => (
        <Link
          href={`/admin/businesses/${row.businessId}`}
          className="touch-target inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("list.viewDetail")}
        </Link>
      ),
    },
  ];

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="min-w-0">
        <h1 className="text-2xl font-semibold break-words sm:text-3xl">
          {t("list.title")}
        </h1>
        <p className="mt-1 text-base break-words text-muted-foreground">
          {t("list.subtitle")}
        </p>
      </header>

      <section aria-label={t("list.filterLabel")} className="min-w-0">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={statusFilter === "ALL" ? "default" : "outline"}
            aria-pressed={statusFilter === "ALL"}
            onClick={() => handleFilterChange("ALL")}
          >
            {t("list.filterAll")}
          </Button>
          {BUSINESS_STATUSES.map((status) => (
            <Button
              key={status}
              type="button"
              variant={statusFilter === status ? "default" : "outline"}
              aria-pressed={statusFilter === status}
              onClick={() => handleFilterChange(status)}
            >
              {t(`status.${status}`)}
            </Button>
          ))}
        </div>
      </section>

      {query.isError && (
        <Banner variant="error" title={t("list.errorTitle")}>
          <div className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              {t("list.retry")}
            </Button>
          </div>
        </Banner>
      )}

      {query.isLoading && rows.length === 0 ? (
        <div
          role="status"
          aria-label={t("list.loading")}
          className="flex flex-col gap-3"
        >
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : (
        <ResponsiveTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.businessId}
          caption={t("list.tableCaption")}
          emptyState={
            <EmptyState
              icon={Building2}
              title={t("list.emptyTitle")}
              description={t("list.emptyDescription")}
            />
          }
        />
      )}

      {nextCursor && (
        <div className="flex justify-center">
          <Button
            type="button"
            size="lg"
            variant="outline"
            disabled={query.isFetching}
            onClick={handleLoadMore}
          >
            {query.isFetching ? t("list.loadingMore") : t("list.loadMore")}
          </Button>
        </div>
      )}
    </main>
  );
}
