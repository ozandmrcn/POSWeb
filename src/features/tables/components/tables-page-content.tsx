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
import { useRouter } from "@/i18n/navigation";
import {
  Check,
  CircleAlert,
  Clock,
  MoreVertical,
  Pencil,
  Plus,
  ReceiptText,
  Trash2,
  Users,
} from "lucide-react";
import { Banner } from "@/components/banner";
import { ServiceSnapshot } from "@/components/service-snapshot";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  CreateTableRequest,
  Table,
  UpdateTableRequest,
} from "@/lib/api/types";
import { ApiError } from "@/lib/api/client";
import { formatDuration } from "@/lib/duration";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { useOpenBill } from "@/features/bills/hooks/use-open-bill";
import { useCreateTable } from "../hooks/use-create-table";
import { useDeleteTable } from "../hooks/use-delete-table";
import { useListTables } from "../hooks/use-list-tables";
import { useUpdateTable } from "../hooks/use-update-table";
import { TableBillActionsMenu } from "./table-bill-actions-menu";

type EditorState = {
  id?: string;
  name: string;
  seats: string;
  isActive: boolean;
};

function tableSeats(table: Table): number | null {
  return typeof table.seats === "number" ? table.seats : null;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function tableIsWritable(
  role: string | null | undefined,
  status: string | null | undefined,
) {
  return (role === "OWNER" || role === "CASHIER") && status === "ACTIVE";
}

function isAccessReadOnlyError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "ACCESS_READ_ONLY";
}

export function TablesPageContent() {
  const t = useTranslations("TablesPage");
  const snapshotT = useTranslations("ServiceSnapshot");
  const locale = useLocale();
  const router = useRouter();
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
  const [menuTableId, setMenuTableId] = useState<string | null>(null);

  const tableRows = useMemo(() => tables.data?.data ?? [], [tables.data?.data]);
  const openBillByTable = useMemo(
    () =>
      new Map(
        (openBills.data?.data ?? []).map((bill) => [
          bill.tableId as string | null,
          bill,
        ]),
      ),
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

  const freeTables = useMemo(
    () =>
      tableRows.filter(
        (table) => table.isActive && !openBillByTable.has(table.id),
      ),
    [tableRows, openBillByTable],
  );

  const mergeTargetsForTable = useMemo(
    () =>
      (openBills.data?.data ?? []).filter(
        (bill) =>
          (bill.tableId as string | null) !== (menuTableId ?? "") &&
          bill.status === "OPEN",
      ),
    [openBills.data?.data, menuTableId],
  );

  const handleTableTap = (
    table: Table,
    bill: typeof openBillByTable extends Map<string, infer V>
      ? V
      : never | undefined,
  ) => {
    if (bill) {
      router.push(`/${locale}/tables/${table.id}/order`);
    } else {
      setSelectedTableId(table.id);
    }
  };

  const openMenu = (tableId: string) => {
    setMenuTableId(tableId);
  };

  const closeMenu = () => {
    setMenuTableId(null);
  };

  const handleActionComplete = () => {
    closeMenu();
  };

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
    } catch (error) {
      if (isAccessReadOnlyError(error)) {
        setFormError(t("writeDenied"));
      } else {
        setFormError(t("saveError"));
      }
    }
  };

  const startBill = async (tableId: string) => {
    setActionError(null);
    setSelectedTableId(tableId);
    try {
      const opened = await openBill.mutateAsync({ tableId });
      if (opened?.id) {
        router.push(`/bills?billId=${opened.id}`);
      }
    } catch (error) {
      if (isAccessReadOnlyError(error)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("openBillError"));
      }
    }
  };

  const removeTable = async () => {
    if (!deleteId) return;
    setActionError(null);
    try {
      await deleteTable.mutateAsync({ tableId: deleteId });
      if (selectedTableId === deleteId) setSelectedTableId(null);
      setDeleteId(null);
    } catch (error) {
      if (isAccessReadOnlyError(error)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("deleteError"));
      }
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
            onClick={() => {
              setFormError(null);
              setEditor({ name: "", seats: "", isActive: true });
            }}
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
        <section className="min-w-0 rounded-3xl border bg-card p-3 text-card-foreground shadow-sm sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold sm:text-xl">
                {t("floorTitle")}
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                {t("floorBody")}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold sm:text-sm">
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
            <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4 2xl:grid-cols-5">
              {tableRows.map((table: Table) => {
                const bill = openBillByTable.get(
                  table.id,
                ) as typeof openBillByTable extends Map<string, infer V>
                  ? V
                  : never | undefined;
                const selected = table.id === selectedTableId;
                const seats = tableSeats(table);
                const numericName = /^\d+$/.test(table.name.trim());
                const tableRecord = table as Record<string, unknown>;
                const billRecord = bill as Record<string, unknown> | undefined;
                const billOpenDuration =
                  typeof billRecord?.openDurationSeconds === "number"
                    ? (billRecord.openDurationSeconds as number)
                    : undefined;
                const tableOpenDuration =
                  typeof tableRecord.openDurationSeconds === "number"
                    ? (tableRecord.openDurationSeconds as number)
                    : undefined;
                const duration = bill
                  ? formatDuration(
                      tableOpenDuration ?? billOpenDuration,
                      (key, values) => snapshotT(key, values),
                    )
                  : null;
                const actor = bill
                  ? optionalString(
                      typeof billRecord?.openedByUserName === "string"
                        ? (billRecord.openedByUserName as string)
                        : null,
                    )
                  : null;
                return (
                  <article
                    key={table.id}
                    className={`min-w-0 rounded-xl border p-2.5 transition-colors ${selected ? "border-primary ring-2 ring-primary/20" : bill ? "bg-status-occupied/8" : "bg-background"} ${!table.isActive ? "opacity-60" : ""}`}
                  >
                    <div className="flex w-full min-w-0 gap-2">
                      <button
                        type="button"
                        onClick={() => handleTableTap(table, bill)}
                        className="flex-1 min-w-0 min-h-24 flex-col items-start justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <div
                          className={`flex w-full min-w-0 flex-wrap gap-x-2 gap-y-1 ${numericName ? "justify-end" : "items-start justify-between"}`}
                        >
                          {!numericName && (
                            <span className="max-w-full min-w-0 truncate text-sm font-semibold sm:text-base">
                              {table.name}
                            </span>
                          )}
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-4 ${bill ? "bg-status-occupied/15 text-status-occupied" : "bg-status-free/15 text-status-free"}`}
                          >
                            {bill ? (
                              <CircleAlert
                                aria-hidden="true"
                                className="size-3"
                              />
                            ) : (
                              <Check aria-hidden="true" className="size-3" />
                            )}
                            {bill ? t("occupied") : t("free")}
                          </span>
                        </div>
                        {numericName && (
                          <span className="flex min-h-10 w-full flex-1 items-center justify-center text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                            {table.name.trim()}
                          </span>
                        )}
                        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                          <Users
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                          <span className="truncate">
                            {seats
                              ? t("seats", { count: seats })
                              : t("seatsUnknown")}
                          </span>
                          {bill && (
                            <>
                              <span aria-hidden="true">·</span>
                              <Clock
                                aria-hidden="true"
                                className="size-3 shrink-0"
                              />
                              <span className="truncate">
                                {duration ?? t("unknownDuration")}
                              </span>
                              {actor && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{actor}</span>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </button>
                      {bill && canWrite && (
                        <button
                          type="button"
                          aria-label={t("tableActions")}
                          onClick={() => openMenu(table.id)}
                          className="touch-target inline-flex items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 self-start mt-2"
                        >
                          <MoreVertical aria-hidden="true" className="size-4" />
                        </button>
                      )}
                    </div>
                    {canWrite && !bill && (
                      <div className="mt-2 flex justify-end gap-1.5 border-t pt-2">
                        <button
                          type="button"
                          aria-label={t("editTable", { name: table.name })}
                          onClick={() => {
                            setFormError(null);
                            setEditor({
                              id: table.id,
                              name: table.name,
                              seats: seats?.toString() ?? "",
                              isActive: table.isActive,
                            });
                          }}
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
                    {menuTableId === table.id && bill && (
                      <TableBillActionsMenu
                        bill={bill}
                        businessId={businessId}
                        open={true}
                        onOpenChange={closeMenu}
                        freeTables={freeTables}
                        mergeTargets={mergeTargetsForTable.filter(
                          (b) => (b.tableId as string | null) !== table.id,
                        )}
                        onActionComplete={handleActionComplete}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside
          data-tables-detail-pane="true"
          className="sticky bottom-0 z-20 min-w-0 max-h-[45dvh] overflow-y-auto rounded-3xl border bg-card/95 p-5 text-card-foreground shadow-lg backdrop-blur sm:p-6 lg:top-6 lg:bottom-auto lg:max-h-none lg:self-start lg:overflow-visible lg:bg-card lg:shadow-sm lg:backdrop-blur-none"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("detailEyebrow")}
          </p>
          {selectedTable ? (
            <>
              <h2 className="mt-2 break-words text-2xl font-semibold">
                {selectedTable.name}
              </h2>
              {selectedBill ? (
                <div className="mt-4 sm:mt-6 rounded-2xl border bg-background p-3 sm:p-4 pb-safe">
                  <p className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    {t("openBill")}
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-semibold">
                    {new Intl.NumberFormat(locale, {
                      style: "currency",
                      currency: selectedBill.currency,
                    }).format(selectedBill.totalKurus / 100)}
                  </p>
                  <p className="mt-2 text-base text-muted-foreground">
                    {t("items", { count: selectedBill.items?.length ?? 0 })}
                  </p>
                  <div className="mt-2 sm:mt-4">
                    <ServiceSnapshot bill={selectedBill} />
                  </div>
                  <Link
                    href={`/${locale}/bills?billId=${selectedBill.id}`}
                    className="mt-2 sm:mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {t("continueBill")}
                  </Link>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed p-4">
                  <p className="text-base text-muted-foreground">
                    {selectedTable.isActive ? t("freeBody") : t("inactiveBody")}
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

      <Dialog
        open={Boolean(editor)}
        onOpenChange={(open) => {
          if (!open) {
            setEditor(null);
            setFormError(null);
          }
        }}
      >
        <DialogContent
          closeLabel={t("close")}
          className="rounded-t-[2rem] border-primary/15 bg-card/95 p-5 shadow-2xl shadow-primary/10 backdrop-blur-xl sm:p-7 md:max-h-none md:overflow-visible md:rounded-[2rem]"
        >
          <DialogHeader className="pr-8">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              {t("editorEyebrow")}
            </p>
            <DialogTitle className="text-2xl font-semibold">
              {editor?.id ? t("editTitle") : t("addTitle")}
            </DialogTitle>
            <DialogDescription>{t("editorBody")}</DialogDescription>
          </DialogHeader>
          {editor && (
            <>
              {formError && (
                <p className="rounded-2xl bg-destructive/10 p-3 text-base text-destructive">
                  {formError}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-base font-medium">
                  {t("nameLabel")}
                  <input
                    value={editor.name}
                    onChange={(event) =>
                      setEditor({ ...editor, name: event.target.value })
                    }
                    className="min-h-12 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    autoComplete="off"
                    autoFocus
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
                  <div className="rounded-2xl border bg-background p-4 sm:col-span-2">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-base font-semibold">
                          {t("activeLabel")}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {editor.isActive ? t("activeOn") : t("activeOff")}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={editor.isActive}
                        aria-label={t("activeLabel")}
                        onClick={() =>
                          setEditor({ ...editor, isActive: !editor.isActive })
                        }
                        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${editor.isActive ? "bg-primary" : "bg-muted-foreground/40"}`}
                      >
                        <span
                          className={`size-6 rounded-full bg-white shadow-sm transition-transform ${editor.isActive ? "translate-x-6" : "translate-x-0"}`}
                        />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter className="-mx-5 -mb-5 mt-1 rounded-b-[2rem] bg-muted/40 p-5 sm:-mx-7 sm:-mb-7 sm:p-7">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setEditor(null)}
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => void submitEditor()}
                  disabled={createTable.isPending || updateTable.isPending}
                >
                  {createTable.isPending || updateTable.isPending
                    ? t("saving")
                    : t("save")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
      >
        <DialogContent
          closeLabel={t("close")}
          className="rounded-t-[2rem] border-destructive/20 bg-card/95 p-5 shadow-2xl shadow-destructive/10 backdrop-blur-xl sm:p-7 md:rounded-[2rem]"
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="text-2xl font-semibold">
              {t("deleteTitle")}
            </DialogTitle>
            <DialogDescription>{t("deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="-mx-5 -mb-5 mt-2 rounded-b-[2rem] bg-destructive/5 p-5 sm:-mx-7 sm:-mb-7 sm:p-7">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setDeleteId(null)}
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="lg"
              onClick={() => void removeTable()}
              disabled={deleteTable.isPending}
            >
              {deleteTable.isPending ? t("deleting") : t("deleteConfirmAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
