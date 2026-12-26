/*
 * Admin subscriptions workspace. The backend has no list of subscriptions
 * across businesses, so one business is chosen and its history and manual
 * actions are shown, the same panel as on the business detail.
 */
"use client";

import { ArrowRight, CreditCard } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { ApiClient } from "@/lib/api/client";
import type { SessionManager } from "@/lib/session/session";
import { useAdminBusinesses } from "../hooks/use-admin-businesses";
import {
  AdminBusinessStatusBadge,
  getClosedAtIso,
} from "./admin-business-status-badge";
import { AdminSubscriptionPanel } from "./admin-subscription-panel";

export function AdminSubscriptionsPageContent({
  client,
  manager,
}: {
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminSubscriptions");
  const businessesQuery = useAdminBusinesses({ client, manager, limit: 100 });
  const [selectedId, setSelectedId] = useState("");
  const businesses = businessesQuery.data?.data ?? [];
  const selected = businesses.find((item) => item.businessId === selectedId);

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="min-w-0">
        <h1 className="text-2xl font-semibold break-words sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 max-w-prose text-base break-words text-muted-foreground">
          {t("subtitle")}
        </p>
      </header>

      {businessesQuery.isError && (
        <Banner variant="error" title={t("loadError")}>
          <Button
            type="button"
            variant="outline"
            className="touch-target mt-2"
            onClick={() => void businessesQuery.refetch()}
          >
            {t("retry")}
          </Button>
        </Banner>
      )}

      <section className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <label htmlFor="admin-subscription-business" className="font-medium">
          {t("business")}
        </label>
        <select
          id="admin-subscription-business"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          className="min-h-11 w-full max-w-xl rounded-lg border bg-background px-3 text-base"
        >
          <option value="">{t("choose")}</option>
          {businesses.map((business) => (
            <option key={business.businessId} value={business.businessId}>
              {business.businessName}
            </option>
          ))}
        </select>
        {businessesQuery.data?.meta.hasMore && (
          <p className="text-sm text-muted-foreground">{t("more")}</p>
        )}
        {selected && (
          <div className="flex flex-wrap items-center gap-3">
            <AdminBusinessStatusBadge
              status={selected.status}
              closedAt={selected.closedAt}
            />
            <Link
              href={`/admin/businesses/${selected.businessId}`}
              className="touch-target inline-flex items-center gap-2 rounded-lg px-2 text-base font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t("openBusiness")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        )}
      </section>

      {selected ? (
        // Keyed: history pages and dialogs belong to one business.
        <AdminSubscriptionPanel
          key={selected.businessId}
          businessId={selected.businessId}
          closed={Boolean(getClosedAtIso(selected.closedAt))}
          client={client}
          manager={manager}
        />
      ) : (
        <EmptyState
          icon={CreditCard}
          title={t("emptyTitle")}
          description={t("choose")}
        />
      )}
    </main>
  );
}
