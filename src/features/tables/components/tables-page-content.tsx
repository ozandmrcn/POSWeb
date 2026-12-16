/*
 * Tables workspace (Web PLAN 5.1). Table records come from the tables API;
 * occupied state is derived from the backend's OPEN bills because a table
 * itself has no status field. The screen keeps the POS OS layout: a touch
 * grid on phones, a grid plus detail pane from lg, and role/status-aware
 * write actions for owners and cashiers.
 */
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import {
  Check,
  CircleAlert,
  Pencil,
  Plus,
  ReceiptText,
  Trash2,
  Users,
} from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import type {
  CreateTableRequest,
  Table,
  UpdateTableRequest,
} from "@/lib/api/types";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { useOpenBill } from "@/features/bills/hooks/use-open-bill";
import { useCreateTable } from "../hooks/use-create-table";
import { useDeleteTable } from "../hooks/use-delete-table";
import { useListTables } from "../hooks/use-list-tables";
import { useUpdateTable } from "../hooks/use-update-table";

type EditorState = {
  id?: string;
  name: string;
  seats: string;
  isActive: boolean;
};

function tableSeats(table: Table): number | null {
  return typeof table.seats === "number" ? table.seats : null;
}

function tableIsWritable(
  role: string | null | undefined,
  status: string | null | undefined,
) {
  return (role === "OWNER" || role === "CASHIER") && status === "ACTIVE";
}

export function TablesPageContent() {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const tables = useListTables({
    businessId,
    enabled: signedIn && Boolean(businessId),
    limit: 100,
  });
  const openBills = useListBills({
    businessId,
    enabled: signedIn && Boolean(businessId),
    status: "OPEN",
    limit: 100,
  });
  const createTable = useCreateTable({ businessId });
  const updateTable = useUpdateTable({ businessId });
  const deleteTable = useDeleteTable({ businessId });
  const openBill = useOpenBill({ businessId });
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const tableRows = tables.data?.data ?? [];
  const openBillByTable = useMemo(
    () =>
      new Map((openBills.data?.data ?? []).map((bill) => [bill.tableId, bill])),
    [openBills.data?.data],
  );
  const selectedTable =
    tableRows.find((table) => table.id === selectedTableId) ?? null;
  const selectedBill = selectedTableId
    ? openBillByTable.get(selectedTableId)
    : undefined;
  const canWrite = tableIsWritable(me.data?.userRole, me.data?.businessStatus);
  const loading =
    !signedIn || me.isLoading || tables.isLoading || openBills.isLoading;

  if (loading) {
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
  }

  if (me.isError || tables.isError || openBills.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const submitEditor = async () => {
    if (!editor) return;
    const name = editor.name.trim();
    const seats = editor.seats.trim() ? Number(editor.seats) : undefined;
    if (name.length < 1 || name.length > 80) {
      setFormError(t("validation.name"));
      return;
    }
    if (
      seats !== undefined &&
      (!Number.isInteger(seats) || seats < 1 || seats > 1000)
    ) {
      setFormError(t("validation.seats"));
      return;
    }
    setFormError(null);
    try {
      if (editor.id) {
        const input = {
          name,
          seats: seats ?? null,
          isActive: editor.isActive,
        } as UpdateTableRequest;
        await updateTable.mutateAsync({ tableId: editor.id, input });
      } else {
        const input: CreateTableRequest =
          seats === undefined ? { name } : { name, seats };
        await createTable.mutateAsync({ input });
      }
      setEditor(null);
    } catch {
      setFormError(t("saveError"));
    }
  };

  const startBill = async (tableId: string) => {
    setActionError(null);
    setSelectedTableId(tableId);
    try {
      await openBill.mutateAsync({ tableId });
    } catch {
      setActionError(t("openBillError"));
    }
  };

  const removeTable = async () => {
    if (!deleteId) return;
    setActionError(null);
    try {
      await deleteTable.mutateAsync({ tableId: deleteId });
      if (selectedTableId === deleteId) setSelectedTableId(null);
      setDeleteId(null);
    } catch {
      setActionError(t("deleteError"));
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 break-words text-3xl font-semibold sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("body")}
          </p>
        </div>
        {canWrite && (
          <Button
            type="button"
            size="lg"
            onClick={() => setEditor({ name: "", seats: "", isActive: true })}
          >
            <Plus aria-hidden="true" />
            {t("addTable")}
          </Button>
        )}
      </header>

      {!canWrite && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
        />
      )}
      {actionError && <Banner variant="error" title={actionError} />}

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.38fr)]">
        <section className="min-w-0 rounded-3xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{t("floorTitle")}</h2>
              <p className="text-base text-muted-foreground">
                {t("floorBody")}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-sm font-semibold">
              {t("tableCount", { count: tableRows.length })}
            </span>
          </div>

          {tableRows.length === 0 ? (
            <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed p-6 text-center">
              <div>
                <ReceiptText
                  className="mx-auto size-10 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="mt-3 text-lg font-semibold">{t("emptyTitle")}</p>
                <p className="mt-1 text-base text-muted-foreground">
                  {t("emptyBody")}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {tableRows.map((table) => {
                const bill = openBillByTable.get(table.id);
                const selected = table.id === selectedTableId;
                const seats = tableSeats(table);
                return (
                  <article
                    key={table.id}
                    className={`min-w-0 rounded-2xl border p-4 transition-colors ${selected ? "border-primary ring-2 ring-primary/20" : "bg-background"} ${!table.isActive ? "opacity-60" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTableId(table.id)}
                      className="flex min-h-28 w-full min-w-0 flex-col items-start justify-between gap-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <div className="flex w-full min-w-0 items-start justify-between gap-3">
                        <span className="min-w-0 truncate text-lg font-semibold">
                          {table.name}
                        </span>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${bill ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"}`}
                        >
                          {bill ? (
                            <CircleAlert
                              aria-hidden="true"
                              className="size-3.5"
                            />
                          ) : (
                            <Check aria-hidden="true" className="size-3.5" />
                          )}
                          {bill ? t("occupied") : t("free")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Users aria-hidden="true" className="size-4" />
                        {seats
                          ? t("seats", { count: seats })
                          : t("seatsUnknown")}
                      </div>
                    </button>
                    {canWrite && (
                      <div className="mt-3 flex justify-end gap-2 border-t pt-3">
                        <button
                          type="button"
                          aria-label={t("editTable", { name: table.name })}
                          onClick={() =>
                            setEditor({
                              id: table.id,
                              name: table.name,
                              seats: seats?.toString() ?? "",
                              isActive: table.isActive,
                            })
                          }
                          className="touch-target inline-flex items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={t("deleteTable", { name: table.name })}
                          onClick={() => setDeleteId(table.id)}
                          disabled={Boolean(bill)}
                          className="touch-target inline-flex items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("detailEyebrow")}
          </p>
          {selectedTable ? (
            <>
              <h2 className="mt-2 break-words text-2xl font-semibold">
                {selectedTable.name}
              </h2>
              {selectedBill ? (
                <div className="mt-6 rounded-2xl border bg-background p-4">
                  <p className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    {t("openBill")}
                  </p>
                  <p className="mt-2 text-3xl font-semibold">
                    {new Intl.NumberFormat(locale, {
                      style: "currency",
                      currency: selectedBill.currency,
                    }).format(selectedBill.totalKurus / 100)}
                  </p>
                  <p className="mt-1 text-base text-muted-foreground">
                    {t("items", { count: selectedBill.items?.length ?? 0 })}
                  </p>
                  <Link
                    href={`/${locale}/bills?billId=${selectedBill.id}`}
                    className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {t("continueBill")}
                  </Link>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed p-4">
                  <p className="text-base text-muted-foreground">
                    {t("freeBody")}
                  </p>
                  {canWrite && selectedTable.isActive && (
                    <Button
                      type="button"
                      size="lg"
                      className="mt-4 w-full"
                      onClick={() => void startBill(selectedTable.id)}
                      disabled={openBill.isPending}
                    >
                      <ReceiptText aria-hidden="true" />
                      {openBill.isPending ? t("openingBill") : t("openNewBill")}
                    </Button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed p-5 text-base text-muted-foreground">
              {t("selectBody")}
            </div>
          )}
        </aside>
      </div>

      {editor && (
        <div className="rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">
              {editor.id ? t("editTitle") : t("addTitle")}
            </h2>
            <button
              type="button"
              onClick={() => setEditor(null)}
              className="touch-target rounded-xl px-3 text-muted-foreground hover:bg-muted"
            >
              {t("close")}
            </button>
          </div>
          {formError && (
            <p className="mt-4 text-base text-destructive">{formError}</p>
          )}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-base font-medium">
              {t("nameLabel")}
              <input
                value={editor.name}
                onChange={(event) =>
                  setEditor({ ...editor, name: event.target.value })
                }
                className="min-h-12 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                autoComplete="off"
              />
            </label>
            <label className="flex flex-col gap-2 text-base font-medium">
              {t("seatsLabel")}
              <input
                value={editor.seats}
                onChange={(event) =>
                  setEditor({ ...editor, seats: event.target.value })
                }
                inputMode="numeric"
                className="min-h-12 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            {editor.id && (
              <label className="flex items-center gap-3 text-base font-medium sm:col-span-2">
                <input
                  type="checkbox"
                  checked={editor.isActive}
                  onChange={(event) =>
                    setEditor({ ...editor, isActive: event.target.checked })
                  }
                  className="size-5 accent-primary"
                />
                {t("activeLabel")}
              </label>
            )}
          </div>
          <Button
            type="button"
            size="lg"
            className="mt-5"
            onClick={() => void submitEditor()}
            disabled={createTable.isPending || updateTable.isPending}
          >
            {createTable.isPending || updateTable.isPending
              ? t("saving")
              : t("save")}
          </Button>
        </div>
      )}

      {deleteId && (
        <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-5 sm:p-6">
          <p className="text-base font-semibold">{t("deleteConfirm")}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              type="button"
              variant="destructive"
              size="lg"
              onClick={() => void removeTable()}
              disabled={deleteTable.isPending}
            >
              {deleteTable.isPending ? t("deleting") : t("deleteConfirmAction")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setDeleteId(null)}
            >
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
