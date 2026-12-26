/*
 * Table-request workspace. Requests stay separate from Tables and Bills so
 * the floor map and transaction workspace keep their single primary jobs.
 * Server responses own status, versions and request identity; this component
 * only manages filters and explicit staff actions.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BellRing, CircleAlert } from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMe } from "@/features/auth/hooks/use-me";
import { useListAllProducts } from "@/features/menu/hooks/use-list-all-products";
import { mayUser } from "@/features/permissions/may-user";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import { useTableLabels } from "@/features/tables/hooks/use-table-labels";
import { Link } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import { useAcceptTableRequest } from "../hooks/use-accept-table-request";
import { useCancelTableRequest } from "../hooks/use-cancel-table-request";
import { useCompleteTableRequest } from "../hooks/use-complete-table-request";
import { useListTableRequests } from "../hooks/use-list-table-requests";
import { useRejectTableRequest } from "../hooks/use-reject-table-request";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import { useReadNotifications } from "@/features/notifications/hooks/use-read-notifications";
import { requestErrorKey } from "../request-errors";
import type {
  TableRequest,
  TableRequestStatus,
  TableRequestType,
} from "../types";
import { useFindOrder } from "../hooks/use-find-order";
import { WaiterCalls } from "./waiter-calls";
import { RequestCard } from "./request-card";
import { RequestCreateForm } from "./request-create-form";

type StatusFilter = TableRequestStatus | "ALL";

const STATUSES: TableRequestStatus[] = [
  "PENDING",
  "ACCEPTED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
  "EXPIRED",
];

export function RequestsPageContent({
  view = "requests",
}: {
  /** The calls view is where a waiter call notice leads. */
  view?: "requests" | "calls";
}) {
  const t = useTranslations("RequestsPage");
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const enabled = signedIn && Boolean(businessId);
  const canCreate = mayUser(me.data, "TABLE_REQUESTS_CREATE");
  const canHandle = mayUser(me.data, "TABLE_REQUESTS_HANDLE");
  // Without a choice, whoever handles requests starts at the waiting ones.
  const [chosenStatus, setStatus] = useState<StatusFilter | null>(null);
  const status = chosenStatus ?? (canHandle ? "PENDING" : "ALL");
  const [type, setType] = useState<TableRequestType | "ALL">("ALL");
  const [numberDraft, setNumberDraft] = useState("");
  const [orderNumber, setOrderNumber] = useState<number | null>(null);
  const found = useFindOrder({ businessId, orderNumber });
  const [rejecting, setRejecting] = useState<TableRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ id: string; text: string } | null>(
    null,
  );

  // Opening the queue reads its notices.
  const notifications = useNotifications({ businessId, enabled });
  const { mutate: markRead } = useReadNotifications({ businessId });
  const unreadIds = (notifications.data?.data ?? [])
    .filter((row) => row.type === "TABLE_REQUEST" && !row.readAt)
    .map((row) => row.id)
    .join();
  useEffect(() => {
    if (unreadIds) markRead({ ids: unreadIds.split(",") });
  }, [markRead, unreadIds]);

  const tables = useListTables({
    businessId,
    enabled,
    isActive: true,
    limit: "all",
  });
  const products = useListAllProducts({ businessId, enabled });
  const requests = useListTableRequests({
    businessId,
    enabled,
    status: status === "ALL" ? undefined : status,
    type: type === "ALL" ? undefined : type,
    limit: 50,
  });
  const accept = useAcceptTableRequest({ businessId });
  const reject = useRejectTableRequest({ businessId });
  const complete = useCompleteTableRequest({ businessId });
  const cancel = useCancelTableRequest({ businessId });
  const tableRows = useMemo(() => tables.data?.data ?? [], [tables.data?.data]);
  const { labels: tableNames } = useTableLabels(tableRows, businessId);

  const loading =
    !signedIn || me.isLoading || tables.isLoading || requests.isLoading;
  if (loading) return <PosOsLoader label={t("loading")} />;
  if (me.isError || tables.isError || requests.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  // A looked-up number replaces the queue until the search is cleared.
  const rows =
    (orderNumber === null ? requests.data?.data : found.data?.data) ?? [];
  const currency = products.data?.[0]?.currency ?? "TRY";
  const busy = accept.isPending || complete.isPending || cancel.isPending;

  const runAction = async (request: TableRequest, mutation: typeof accept) => {
    setFailed(null);
    try {
      await mutation.mutateAsync({
        requestId: request.id,
        version: request.version,
      });
    } catch (error) {
      setFailed({ id: request.id, text: t(requestErrorKey(error)) });
      void requests.refetch();
    }
  };

  const closeReject = () => {
    setRejecting(null);
    setRejectionReason("");
    setRejectError(null);
  };

  const handleReject = async () => {
    if (!rejecting) return;
    const reason = rejectionReason.trim();
    if (reason.length < 1 || reason.length > 500) {
      setRejectError(t("rejectionValidation"));
      return;
    }
    setRejectError(null);
    try {
      await reject.mutateAsync({
        requestId: rejecting.id,
        version: rejecting.version,
        rejectionReason: reason,
      });
      closeReject();
    } catch (error) {
      setRejectError(t(requestErrorKey(error)));
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("body")}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl border bg-card px-4 py-3 text-sm">
          <BellRing aria-hidden="true" className="size-5 text-primary" />
          <span>
            {t("count", {
              count: rows.filter((row) => row.status === "PENDING").length,
            })}
          </span>
        </div>
      </header>

      <nav aria-label={t("viewsLabel")} className="flex flex-wrap gap-2">
        {(["requests", "calls"] as const).map((name) => (
          <Link
            key={name}
            href={name === "calls" ? "/requests?view=calls" : "/requests"}
            aria-current={view === name ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-2xl border px-4 font-medium ${view === name ? "bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {t(`views.${name}`)}
          </Link>
        ))}
      </nav>
      {view === "calls" ? (
        <WaiterCalls businessId={businessId} tableNames={tableNames} />
      ) : (
        <>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const value = Number(numberDraft);
              setOrderNumber(
                Number.isInteger(value) && value > 0 ? value : null,
              );
            }}
          >
            <label className="block text-sm font-medium">
              {t("orderNumber")}
              <input
                inputMode="numeric"
                value={numberDraft}
                maxLength={6}
                onChange={(event) => setNumberDraft(event.target.value)}
                className="mt-1 min-h-12 w-36 rounded-2xl border bg-background px-3 text-base"
              />
            </label>
            <Button type="submit" variant="outline" className="min-h-12">
              {t("find")}
            </Button>
            {orderNumber !== null && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-12"
                onClick={() => {
                  setOrderNumber(null);
                  setNumberDraft("");
                }}
              >
                {t("showAll")}
              </Button>
            )}
          </form>
          {canCreate && (
            <RequestCreateForm
              businessId={businessId}
              tables={tableRows.map((table) => ({
                id: table.id,
                name: tableNames.get(table.id) ?? table.name,
              }))}
              products={(products.data ?? []).filter((item) => item.isActive)}
            />
          )}

          <section className="grid grid-cols-1 gap-3 rounded-3xl border bg-card p-4 shadow-sm sm:grid-cols-2 sm:p-5">
            <label className="block">
              <span className="text-sm font-medium">{t("statusFilter")}</span>
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as StatusFilter)
                }
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              >
                <option value="ALL">{t("allStatuses")}</option>
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {t(`status.${value}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">{t("typeFilter")}</span>
              <select
                value={type}
                onChange={(event) =>
                  setType(event.target.value as TableRequestType | "ALL")
                }
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              >
                <option value="ALL">{t("allTypes")}</option>
                <option value="SERVICE">{t("service")}</option>
                <option value="ADD_ITEMS">{t("addItems")}</option>
              </select>
            </label>
          </section>

          <section className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                tableName={
                  request.tableId
                    ? (tableNames.get(request.tableId) ?? null)
                    : null
                }
                locale={locale}
                currency={currency}
                canHandle={canHandle}
                // Without the permission to handle, only one's own are listed.
                canCancel={
                  !canHandle &&
                  canCreate &&
                  (request.status === "PENDING" ||
                    request.status === "ACCEPTED")
                }
                busy={busy}
                error={failed?.id === request.id ? failed.text : null}
                onAccept={() => void runAction(request, accept)}
                onReject={() => setRejecting(request)}
                onComplete={() => void runAction(request, complete)}
                onCancel={() => void runAction(request, cancel)}
              />
            ))}
          </section>
          {/* A refused request can leave the list; its reason must stay visible. */}
          {failed && !rows.some((row) => row.id === failed.id) && (
            <Banner variant="error" title={failed.text} />
          )}

          {orderNumber === null && requests.hasNextPage && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="min-h-12 self-center"
              disabled={requests.isFetchingNextPage}
              onClick={() => void requests.fetchNextPage()}
            >
              {requests.isFetchingNextPage ? t("loadingMore") : t("loadMore")}
            </Button>
          )}

          {rows.length === 0 && (
            <section className="grid min-h-56 place-items-center rounded-3xl border border-dashed bg-card p-8 text-center">
              <div>
                <CircleAlert
                  aria-hidden="true"
                  className="mx-auto size-10 text-muted-foreground"
                />
                <h2 className="mt-3 text-xl font-semibold">
                  {t("emptyTitle")}
                </h2>
                <p className="mt-2 text-base text-muted-foreground">
                  {t("emptyBody")}
                </p>
              </div>
            </section>
          )}
        </>
      )}

      {rejecting && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) closeReject();
          }}
        >
          <DialogContent closeLabel={t("close")}>
            <DialogHeader>
              <DialogTitle className="pr-10">{t("rejectTitle")}</DialogTitle>
            </DialogHeader>
            <label className="block">
              <span className="text-sm font-medium">
                {t("rejectionReason")}
              </span>
              <textarea
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                maxLength={500}
                className="mt-1 min-h-24 w-full rounded-2xl border bg-background px-3 py-3 text-base"
              />
            </label>
            {rejectError && <Banner variant="error" title={rejectError} />}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={closeReject}
              >
                {t("close")}
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => void handleReject()}
                disabled={reject.isPending}
              >
                {reject.isPending ? t("rejecting") : t("reject")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </main>
  );
}
