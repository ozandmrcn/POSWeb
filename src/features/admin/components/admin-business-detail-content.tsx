/*
 * Admin business detail workspace (Web PLAN 9.2).
 *
 * Reads `GET /v1/admin/businesses/{businessId}` and displays the business
 * name, status, closedAt timestamp (if closed), and full member roster
 * (name, email, role, active state) using `ResponsiveTable`.
 */
"use client";

import { ArrowLeft, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/responsive-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { ApiError, type ApiClient } from "@/lib/api/client";
import type { AdminBusinessMember } from "@/lib/api/types";
import type { SessionManager } from "@/lib/session/session";
import { useAdminBusiness } from "../hooks/use-admin-business";
import {
  AdminBusinessStatusBadge,
  getClosedAtIso,
} from "./admin-business-status-badge";

export function AdminBusinessDetailContent({
  businessId,
  client,
  manager,
}: {
  businessId: string;
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminBusinesses");
  const format = useFormatter();
  const query = useAdminBusiness(businessId, { client, manager });

  const isNotFound =
    query.error instanceof ApiError && query.error.status === 404;

  const memberColumns: ResponsiveColumn<AdminBusinessMember>[] = [
    {
      id: "name",
      header: t("detail.memberColumns.name"),
      cell: (member) => (
        <span className="font-medium break-words">{member.userName}</span>
      ),
    },
    {
      id: "email",
      header: t("detail.memberColumns.email"),
      cell: (member) => (
        <span className="break-all text-muted-foreground">
          {member.userEmail}
        </span>
      ),
    },
    {
      id: "role",
      header: t("detail.memberColumns.role"),
      cell: (member) => t(`roles.${member.role}`),
    },
    {
      id: "active",
      header: t("detail.memberColumns.status"),
      cell: (member) => (
        <span
          className={
            member.isActive
              ? "inline-flex items-center rounded-md bg-status-free/15 px-2 py-1 text-sm font-medium text-status-free"
              : "inline-flex items-center rounded-md bg-status-readonly/15 px-2 py-1 text-sm font-medium text-status-readonly"
          }
        >
          {member.isActive
            ? t("detail.memberActive")
            : t("detail.memberInactive")}
        </span>
      ),
    },
  ];

  const business = query.data;
  const closedAtIso = business ? getClosedAtIso(business.closedAt) : null;

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex items-center">
        <Link
          href="/admin/businesses"
          className="touch-target inline-flex items-center gap-2 rounded-lg px-2 text-base font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-5 shrink-0" />
          <span>{t("detail.backToList")}</span>
        </Link>
      </div>

      {query.isLoading && (
        <div
          role="status"
          aria-label={t("detail.loading")}
          className="flex flex-col gap-4"
        >
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      )}

      {query.isError && (
        <Banner
          variant="error"
          title={
            isNotFound ? t("detail.notFoundTitle") : t("detail.errorTitle")
          }
          description={isNotFound ? t("detail.notFoundDescription") : undefined}
        >
          {!isNotFound && (
            <div className="mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void query.refetch()}
              >
                {t("list.retry")}
              </Button>
            </div>
          )}
        </Banner>
      )}

      {business && (
        <>
          <section className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold break-words sm:text-3xl">
                  {business.businessName}
                </h1>
                <p className="mt-1 text-sm break-all text-muted-foreground">
                  {business.businessId}
                </p>
              </div>
              <div className="shrink-0">
                <AdminBusinessStatusBadge
                  status={business.status}
                  closedAt={business.closedAt}
                />
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">
                  {t("detail.memberCountLabel")}
                </dt>
                <dd className="mt-1 text-lg font-medium">
                  {business.members.length}
                </dd>
              </div>
              {closedAtIso && (
                <div>
                  <dt className="text-sm text-muted-foreground">
                    {t("detail.closedAtLabel")}
                  </dt>
                  <dd className="mt-1 text-base font-medium">
                    {format.dateTime(new Date(closedAtIso), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          <section className="flex min-w-0 flex-col gap-4">
            <h2 className="text-xl font-semibold">
              {t("detail.membersTitle")}
            </h2>
            <ResponsiveTable
              rows={business.members}
              columns={memberColumns}
              rowKey={(member) => member.userId}
              caption={t("detail.membersCaption")}
              emptyState={
                <EmptyState
                  icon={Users}
                  title={t("detail.emptyMembersTitle")}
                  description={t("detail.emptyMembersDescription")}
                />
              }
            />
          </section>
        </>
      )}
    </main>
  );
}
