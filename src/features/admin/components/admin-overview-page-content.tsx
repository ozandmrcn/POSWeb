/*
 * Admin command center (Web PLAN 9R.1).
 *
 * The backend currently exposes a cursor-paginated business list rather than
 * an aggregate admin dashboard endpoint. This workspace therefore labels its
 * metrics as the loaded business slice and never presents client aggregation
 * as authoritative SaaS analytics. Attention rows link to the existing
 * business detail workspace, where audited mutations are performed.
 */
"use client";

import {
  AlertCircle,
  ArrowRight,
  Building2,
  CircleCheck,
  Clock3,
  CreditCard,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { AdminBusinessDto, AdminBusinessStatus } from "@/lib/api/types";
import type { ApiClient } from "@/lib/api/client";
import type { SessionManager } from "@/lib/session/session";
import { useAdminBusinesses } from "../hooks/use-admin-businesses";
import { AdminBusinessStatusBadge } from "./admin-business-status-badge";

const STATUS_ORDER: readonly AdminBusinessStatus[] = [
  "ACTIVE",
  "PENDING_PAYMENT",
  "PAST_DUE",
  "CANCELLED",
  "EXPIRED",
];

const STATUS_ICONS: Record<AdminBusinessStatus, typeof CircleCheck> = {
  ACTIVE: CircleCheck,
  PENDING_PAYMENT: Clock3,
  PAST_DUE: AlertCircle,
  CANCELLED: AlertCircle,
  EXPIRED: Clock3,
};

function getAttentionBusinesses(businesses: AdminBusinessDto[]) {
  return businesses
    .filter((business) => business.status !== "ACTIVE")
    .slice(0, 5);
}

export function AdminOverviewPageContent({
  client,
  manager,
}: {
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminOverview");
  const statusT = useTranslations("AdminBusinesses.status");
  const query = useAdminBusinesses({ client, manager, limit: 20 });
  const businesses = query.data?.data ?? [];

  const statusCounts = STATUS_ORDER.reduce<Record<AdminBusinessStatus, number>>(
    (counts, status) => {
      counts[status] = businesses.filter(
        (business) => business.status === status,
      ).length;
      return counts;
    },
    {
      ACTIVE: 0,
      PENDING_PAYMENT: 0,
      PAST_DUE: 0,
      CANCELLED: 0,
      EXPIRED: 0,
    },
  );
  const attentionBusinesses = getAttentionBusinesses(businesses);
  const memberCount = businesses.reduce(
    (total, business) => total + business.members.length,
    0,
  );
  const attentionCount = businesses.length - statusCounts.ACTIVE;

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex min-w-0 flex-col gap-4 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-primary">
            {t("eyebrow")}
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight break-words sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("description")}
          </p>
        </div>
        <Link
          href="/admin/businesses"
          className="touch-target inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("viewBusinesses")}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </header>

      {query.isError && (
        <Banner variant="error" title={t("errorTitle")}>
          <div className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              {t("retry")}
            </Button>
          </div>
        </Banner>
      )}

      {query.isLoading && businesses.length === 0 ? (
        <div
          role="status"
          aria-label={t("loading")}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : businesses.length === 0 && !query.isError ? (
        <EmptyState
          icon={Building2}
          title={t("emptyTitle")}
          description={t("emptyDescription")}
        />
      ) : (
        <>
          <section
            aria-labelledby="admin-overview-metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <h3 id="admin-overview-metrics" className="sr-only">
              {t("metricsTitle")}
            </h3>
            <MetricCard
              icon={Building2}
              label={t("metrics.businesses")}
              value={businesses.length}
              detail={
                query.data?.meta.hasMore
                  ? t("metrics.loadedWithMore")
                  : t("metrics.loadedComplete")
              }
            />
            <MetricCard
              icon={CircleCheck}
              label={t("metrics.active")}
              value={statusCounts.ACTIVE}
              detail={statusT("ACTIVE")}
            />
            <MetricCard
              icon={AlertCircle}
              label={t("metrics.attention")}
              value={attentionCount}
              detail={t("metrics.attentionDetail")}
            />
            <MetricCard
              icon={Users}
              label={t("metrics.members")}
              value={memberCount}
              detail={t("metrics.membersDetail")}
            />
          </section>

          <section
            aria-labelledby="admin-overview-status"
            className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_0.9fr]"
          >
            <div className="min-w-0 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="admin-overview-status"
                    className="text-xl font-semibold"
                  >
                    {t("statusTitle")}
                  </h3>
                  <p className="mt-1 text-base text-muted-foreground">
                    {t("statusDescription")}
                  </p>
                </div>
                <CreditCard
                  aria-hidden="true"
                  className="size-6 shrink-0 text-primary"
                />
              </div>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {STATUS_ORDER.map((status) => {
                  const Icon = STATUS_ICONS[status];
                  return (
                    <div
                      key={status}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-background/60 p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon
                          aria-hidden="true"
                          className="size-5 shrink-0 text-primary"
                        />
                        <span className="min-w-0 break-words text-base font-medium">
                          {statusT(status)}
                        </span>
                      </div>
                      <span className="text-2xl font-semibold tabular-nums">
                        {statusCounts[status]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-semibold">
                    {t("attentionTitle")}
                  </h3>
                  <p className="mt-1 text-base text-muted-foreground">
                    {t("attentionDescription")}
                  </p>
                </div>
                <AlertCircle
                  aria-hidden="true"
                  className="size-6 shrink-0 text-primary"
                />
              </div>
              <div className="mt-5 flex flex-col gap-2">
                {attentionBusinesses.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-4 text-base text-muted-foreground">
                    {t("attentionEmpty")}
                  </div>
                ) : (
                  attentionBusinesses.map((business) => (
                    <Link
                      key={business.businessId}
                      href={`/admin/businesses/${business.businessId}`}
                      className="touch-target flex min-w-0 items-center justify-between gap-3 rounded-xl border p-3 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {business.businessName}
                        </span>
                        <span className="mt-1 block">
                          <AdminBusinessStatusBadge
                            status={business.status}
                            closedAt={business.closedAt}
                          />
                        </span>
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  ))
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {query.data?.meta.hasMore && (
        <p className="text-sm text-muted-foreground">{t("paginationNote")}</p>
      )}
    </main>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Building2;
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-base font-medium text-muted-foreground">
          {label}
        </span>
        <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
      </div>
      <p className="mt-4 text-4xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}
