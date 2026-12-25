/*
 * Table-request workspace. Requests stay separate from Tables and Bills so
 * the floor map and transaction workspace keep their single primary jobs.
 * Server responses own status, versions and request identity; this component
 * only manages filters, a small creation form and explicit staff actions.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BellRing, Check, CircleAlert, HandPlatter, X } from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import { useTableLabels } from "@/features/tables/hooks/use-table-labels";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { useListTableRequests } from "../hooks/use-list-table-requests";
import { useCreateTableRequest } from "../hooks/use-create-table-request";
import { useAcceptTableRequest } from "../hooks/use-accept-table-request";
import { useRejectTableRequest } from "../hooks/use-reject-table-request";
import { useCompleteTableRequest } from "../hooks/use-complete-table-request";
import { useCancelTableRequest } from "../hooks/use-cancel-table-request";
import { markTableRequestsRead } from "../notifications";
import type {
  TableRequest,
  TableRequestStatus,
  TableRequestType,
} from "../types";

type StatusFilter = TableRequestStatus | "ALL";

function isReadOnly(error: unknown): boolean {
  return error instanceof ApiError && error.code === "ACCESS_READ_ONLY";
}

function tableRequestStatusClass(status: TableRequestStatus): string {
  if (status === "PENDING") return "bg-primary/15 text-primary";
  if (status === "ACCEPTED") return "bg-accent text-accent-foreground";
  if (status === "COMPLETED") return "bg-secondary text-secondary-foreground";
  return "bg-muted text-muted-foreground";
}

export function RequestsPageContent() {
  const t = useTranslations("RequestsPage");
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const isWaiter = me.data?.userRole === "WAITER";
  const canCreate =
    me.data?.userRole === "OWNER" ||
    me.data?.userRole === "MANAGER" ||
    me.data?.userRole === "CASHIER" ||
    me.data?.userRole === "WAITER";
  const canHandle =
    me.data?.userRole === "OWNER" ||
    me.data?.userRole === "MANAGER" ||
    me.data?.userRole === "CASHIER";
  const [status, setStatus] = useState<StatusFilter>(
    isWaiter ? "ALL" : "PENDING",
  );
  const [type, setType] = useState<TableRequestType | "ALL">("ALL");
  const [note, setNote] = useState("");
  const [requestType, setRequestType] = useState<TableRequestType>("SERVICE");
  const [tableId, setTableId] = useState("");
  const [billId, setBillId] = useState("");
  const [barcode, setBarcode] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [rejecting, setRejecting] = useState<TableRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    markTableRequestsRead();
  }, []);

  const tables = useListTables({
    businessId,
    enabled: signedIn && Boolean(businessId),
    isActive: true,
    limit: "all",
  });
  const openBills = useListBills({
    businessId,
    enabled: signedIn && Boolean(businessId),
    status: "OPEN",
    limit: "all",
  });
  const requests = useListTableRequests({
    businessId,
    enabled: signedIn && Boolean(businessId),
    status: status === "ALL" ? undefined : status,
    type: type === "ALL" ? undefined : type,
    // Keep the request queue compatible with older deployed backend builds;
    // the current contract allows more, but 50 is the documented default.
    limit: 50,
  });
  const createRequest = useCreateTableRequest({ businessId });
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

  const runAction = async (
    request: TableRequest,
    action: "accept" | "complete" | "cancel",
  ) => {
    setActionError(null);
    try {
      const mutation =
        action === "accept"
          ? accept
          : action === "complete"
            ? complete
            : cancel;
      await mutation.mutateAsync({
        requestId: request.id,
        version: request.version,
      });
    } catch (error) {
      setActionError(isReadOnly(error) ? t("writeDenied") : t("actionError"));
    }
  };

  const handleReject = async () => {
    if (!rejecting) return;
    const reason = rejectionReason.trim();
    if (reason.length < 1 || reason.length > 500) {
      setActionError(t("rejectionValidation"));
      return;
    }
    setActionError(null);
    try {
      await reject.mutateAsync({
        requestId: rejecting.id,
        version: rejecting.version,
        rejectionReason: reason,
      });
      setRejecting(null);
      setRejectionReason("");
    } catch (error) {
      setActionError(isReadOnly(error) ? t("writeDenied") : t("actionError"));
    }
  };

  const handleCreate = async () => {
    const trimmedNote = note.trim();
    if (!tableId || trimmedNote.length < 1 || trimmedNote.length > 500) {
      setActionError(t("createValidation"));
      return;
    }
    const parsedQuantity = Number(quantity);
    if (
      requestType === "ADD_ITEMS" &&
      (!billId ||
        !barcode.trim() ||
        !Number.isInteger(parsedQuantity) ||
        parsedQuantity < 1 ||
        parsedQuantity > 1000)
    ) {
      setActionError(t("itemValidation"));
      return;
    }
    setActionError(null);
    try {
      await createRequest.mutateAsync({
        input: {
          type: requestType,
          tableId,
          ...(requestType === "ADD_ITEMS" ? { billId } : {}),
          note: trimmedNote,
          ...(requestType === "ADD_ITEMS"
            ? { items: [{ barcode: barcode.trim(), quantity: parsedQuantity }] }
            : {}),
        },
      });
      setNote("");
      setBarcode("");
      setQuantity("1");
    } catch (error) {
      setActionError(isReadOnly(error) ? t("writeDenied") : t("createError"));
    }
  };

  const rows = requests.data?.data ?? [];
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));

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

      {actionError && <Banner variant="error" title={actionError} />}

      {canCreate && (
        <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-3">
            <HandPlatter aria-hidden="true" className="size-5 text-primary" />
            <div>
              <h2 className="text-xl font-semibold">{t("createTitle")}</h2>
              <p className="text-sm text-muted-foreground">{t("createBody")}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium">{t("table")}</span>
              <select
                value={tableId}
                onChange={(event) => setTableId(event.target.value)}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              >
                <option value="">{t("chooseTable")}</option>
                {tableRows.map((table) => (
                  <option key={table.id} value={table.id}>
                    {tableNames.get(table.id) ?? table.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">{t("requestType")}</span>
              <select
                value={requestType}
                onChange={(event) =>
                  setRequestType(event.target.value as TableRequestType)
                }
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              >
                <option value="SERVICE">{t("service")}</option>
                <option value="ADD_ITEMS">{t("addItems")}</option>
              </select>
            </label>
            {requestType === "ADD_ITEMS" && (
              <label className="block">
                <span className="text-sm font-medium">{t("bill")}</span>
                <select
                  value={billId}
                  onChange={(event) => setBillId(event.target.value)}
                  className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
                >
                  <option value="">{t("chooseBill")}</option>
                  {(openBills.data?.data ?? []).map((bill) => (
                    <option key={bill.id} value={bill.id}>
                      {bill.id}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {requestType === "ADD_ITEMS" && (
              <>
                <label className="block">
                  <span className="text-sm font-medium">{t("barcode")}</span>
                  <input
                    value={barcode}
                    onChange={(event) => setBarcode(event.target.value)}
                    className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium">{t("quantity")}</span>
                  <input
                    inputMode="numeric"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
                  />
                </label>
              </>
            )}
            <label className="block md:col-span-2">
              <span className="text-sm font-medium">{t("note")}</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                className="mt-1 min-h-24 w-full rounded-2xl border bg-background px-3 py-3 text-base"
              />
            </label>
          </div>
          <Button
            type="button"
            size="lg"
            className="mt-4"
            onClick={() => void handleCreate()}
            disabled={createRequest.isPending}
          >
            {createRequest.isPending ? t("creating") : t("create")}
          </Button>
        </section>
      )}

      <section className="grid grid-cols-1 gap-3 rounded-3xl border bg-card p-4 shadow-sm sm:grid-cols-2 sm:p-5">
        <label className="block">
          <span className="text-sm font-medium">{t("statusFilter")}</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
          >
            <option value="ALL">{t("allStatuses")}</option>
            <option value="PENDING">{t("pending")}</option>
            <option value="ACCEPTED">{t("accepted")}</option>
            <option value="COMPLETED">{t("completed")}</option>
            <option value="REJECTED">{t("rejected")}</option>
            <option value="CANCELLED">{t("cancelled")}</option>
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
          <article
            key={request.id}
            className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">
                  {t("tableValue", {
                    table: tableNames.get(request.tableId) ?? t("unknownTable"),
                  })}
                </p>
                <h2 className="mt-1 text-lg font-semibold">
                  {request.type === "SERVICE" ? t("service") : t("addItems")}
                </h2>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold ${tableRequestStatusClass(request.status)}`}
              >
                {t(
                  request.status.toLowerCase() as
                    | "pending"
                    | "accepted"
                    | "completed"
                    | "rejected"
                    | "cancelled",
                )}
              </span>
            </div>
            <p className="mt-4 text-base">{request.note}</p>
            <p className="mt-3 text-sm text-muted-foreground">
              {formatDate(request.createdAt)}
            </p>
            {request.rejectionReason && (
              <p className="mt-2 text-sm text-destructive">
                {request.rejectionReason}
              </p>
            )}
            {canHandle && request.status === "PENDING" && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => void runAction(request, "accept")}
                >
                  <Check aria-hidden="true" className="size-4" />
                  {t("accept")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => setRejecting(request)}
                >
                  <X aria-hidden="true" className="size-4" />
                  {t("reject")}
                </Button>
              </div>
            )}
            {canHandle && request.status === "ACCEPTED" && (
              <Button
                type="button"
                size="lg"
                className="mt-4"
                onClick={() => void runAction(request, "complete")}
              >
                <Check aria-hidden="true" className="size-4" />
                {t("complete")}
              </Button>
            )}
            {isWaiter && ["PENDING", "ACCEPTED"].includes(request.status) && (
              <Button
                type="button"
                size="lg"
                variant="outline"
                className="mt-4"
                onClick={() => void runAction(request, "cancel")}
              >
                <X aria-hidden="true" className="size-4" />
                {t("cancelRequest")}
              </Button>
            )}
          </article>
        ))}
      </section>

      {rows.length === 0 && (
        <section className="grid min-h-56 place-items-center rounded-3xl border border-dashed bg-card p-8 text-center">
          <div>
            <CircleAlert
              aria-hidden="true"
              className="mx-auto size-10 text-muted-foreground"
            />
            <h2 className="mt-3 text-xl font-semibold">{t("emptyTitle")}</h2>
            <p className="mt-2 text-base text-muted-foreground">
              {t("emptyBody")}
            </p>
          </div>
        </section>
      )}

      {rejecting && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-4 md:place-items-center"
        >
          <div className="w-full max-w-md rounded-3xl border bg-card p-5 shadow-xl">
            <h2 className="text-xl font-semibold">{t("rejectTitle")}</h2>
            <label className="mt-4 block">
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
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setRejecting(null)}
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
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
