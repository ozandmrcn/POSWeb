/*
 * Tables workspace: the live floor map (Web PLAN 5.1). Table records come from
 * the tables API; occupied state is derived from the backend's OPEN bills
 * because a table itself has no status field. Tapping any table opens its
 * order screen, where the bill is created only when an order is saved, so
 * looking at a free table never occupies it. The "…" button holds the bill
 * actions of an occupied table and the edit/delete actions of a free one.
 */
"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
import { Banner } from "@/components/banner";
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
  Receipt,
  Table,
  UpdateTableRequest,
} from "@/lib/api/types";
import { ApiError } from "@/lib/api/client";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { ReceiptPrintSheet } from "@/features/receipts/components/receipt-print-sheet";
import { useLocalLauncherSettings } from "@/features/settings/hooks/use-local-launcher-settings";
import { useCreateTable } from "../hooks/use-create-table";
import { useDeleteTable } from "../hooks/use-delete-table";
import { useListTables } from "../hooks/use-list-tables";
import { useUpdateTable } from "../hooks/use-update-table";
import { TableBillActionsMenu } from "./table-bill-actions-menu";
import { TableCard } from "./table-card";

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

function isAccessReadOnlyError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "ACCESS_READ_ONLY";
}

export function TablesPageContent() {
  const t = useTranslations("TablesPage");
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
  const { receiptActions } = useLocalLauncherSettings();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  /*
   * `occupied` is remembered from the tap: closing or moving the bill must not
   * turn an open bill menu into the edit/remove dialog of a free table.
   */
  const [menu, setMenu] = useState<{
    tableId: string;
    occupied: boolean;
  } | null>(null);
  const menuTableId = menu?.tableId ?? null;
  const [receipt, setReceipt] = useState<Receipt | null>(null);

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
  const tableNames = useMemo(
    () => new Map(tableRows.map((table) => [table.id, table.name])),
    [tableRows],
  );
  const menuTable = tableRows.find((table) => table.id === menuTableId) ?? null;
  const menuBill = menuTableId ? openBillByTable.get(menuTableId) : undefined;
  const canWrite = tableIsWritable(me.data?.userRole, me.data?.businessStatus);
  // Waiters take orders too; only the subscription state makes this read-only.
  const accessIsActive = me.data?.businessStatus === "ACTIVE";
  const loading =
    !signedIn || me.isLoading || tables.isLoading || openBills.isLoading;

  const freeTables = useMemo(
    () =>
      tableRows.filter(
        (table) => table.isActive && !openBillByTable.has(table.id),
      ),
    [tableRows, openBillByTable],
  );

  const transferTargets = useMemo(
    () =>
      (openBills.data?.data ?? []).filter(
        (bill) =>
          // Counter and takeaway bills have no table to transfer to.
          typeof bill.tableId === "string" &&
          bill.tableId !== menuTableId &&
          bill.status === "OPEN",
      ),
    [openBills.data?.data, menuTableId],
  );

  const closeMenu = () => setMenu(null);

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

  const removeTable = async () => {
    if (!deleteId) return;
    setActionError(null);
    try {
      await deleteTable.mutateAsync({ tableId: deleteId });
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
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-5 px-3 py-5 sm:px-6 sm:py-8">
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

      {!accessIsActive && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
        />
      )}
      {actionError && <Banner variant="error" title={actionError} />}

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
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
            {tableRows.map((table: Table) => (
              <TableCard
                key={table.id}
                table={table}
                bill={openBillByTable.get(table.id)}
                businessId={businessId}
                durationAsOf={openBills.dataUpdatedAt}
                showOptions={canWrite}
                onOpen={() => router.push(`/tables/${table.id}/order`)}
                onOptions={() =>
                  setMenu({
                    tableId: table.id,
                    occupied: openBillByTable.has(table.id),
                  })
                }
              />
            ))}
          </div>
        )}
      </section>

      {menu?.occupied && menuBill && canWrite && (
        <TableBillActionsMenu
          bill={menuBill}
          businessId={businessId}
          open
          onOpenChange={closeMenu}
          freeTables={freeTables}
          transferTargets={transferTargets}
          tableNames={tableNames}
          showPrint={receiptActions}
          onPrint={setReceipt}
          onPrintFailed={() => setActionError(t("paidButPrintFailed"))}
          onActionComplete={closeMenu}
        />
      )}

      <ReceiptPrintSheet receipt={receipt} />

      <Dialog
        open={Boolean(menuTable) && !menu?.occupied && canWrite}
        onOpenChange={(open) => {
          if (!open) closeMenu();
        }}
      >
        <DialogContent closeLabel={t("close")}>
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl font-semibold">
              {menuTable?.name}
            </DialogTitle>
          </DialogHeader>
          {menuTable && (
            <div className="grid gap-2">
              <Button
                type="button"
                size="lg"
                variant="outline"
                className="w-full justify-between"
                onClick={() => {
                  setFormError(null);
                  setEditor({
                    id: menuTable.id,
                    name: menuTable.name,
                    seats: tableSeats(menuTable)?.toString() ?? "",
                    isActive: menuTable.isActive,
                  });
                  closeMenu();
                }}
              >
                {t("editAction")}
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="lg"
                variant="destructive"
                className="w-full justify-between"
                onClick={() => {
                  setDeleteId(menuTable.id);
                  closeMenu();
                }}
              >
                {t("deleteConfirmAction")}
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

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
