/*
 * Tables workspace: the live floor map (Web PLAN 5.1). Table records come from
 * the tables API; occupied state is derived from the backend's OPEN bills
 * because a table itself has no status field. Tapping any table opens its
 * order screen, where the bill is created only when an order is saved, so
 * looking at a free table never occupies it. The "…" button holds the bill
 * actions of an occupied table and the edit/delete actions of a free one;
 * linked tables all lead to the bill they share. Counter and takeaway sales have
 * no table; each open one is a card in front of the tables, newest first.
 *
 * Areas (terrace, garden) are tabs above the grid. They only choose which cards
 * show: menus and pickers always get the whole floor.
 */
"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  Armchair,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Plus,
  ReceiptText,
  Settings2,
  ShoppingBag,
  Store,
} from "lucide-react";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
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
import { ApiError } from "@/lib/api/client";
import type {
  CreateTableRequest,
  Receipt,
  Table,
  UpdateTableRequest,
} from "@/lib/api/types";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { billsByTable } from "@/features/bills/bill-display";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { mayUser } from "@/features/permissions/may-user";
import { ReceiptPrintSheet } from "@/features/receipts/components/receipt-print-sheet";
import { useLocalLauncherSettings } from "@/features/settings/hooks/use-local-launcher-settings";
import { areaPermissions } from "../area-permissions";
import {
  areaNamesOf,
  areaOf,
  areasById,
  floorTabs,
  selectedTab,
  tablesOfTab,
} from "../floor-areas";
import { useCreateTable } from "../hooks/use-create-table";
import { useDeleteTable } from "../hooks/use-delete-table";
import { useReorderTables } from "../hooks/use-reorder-tables";
import { openFloorArea, useFloorArea } from "../hooks/use-floor-area";
import { useListTableAreas } from "../hooks/use-list-table-areas";
import { useListTables } from "../hooks/use-list-tables";
import { useUpdateTable } from "../hooks/use-update-table";
import { tableActionErrorKey } from "../table-actions";
import { ShareCodeExportButton } from "@/features/share-codes/components/share-code-export-button";
import { ShareCodeImportDialog } from "@/features/share-codes/components/share-code-import-dialog";
import {
  isSaleBill,
  newSaleRouteId,
  saleName,
  saleRouteId,
  saleTypeOf,
} from "../order-target";
import { AREA_SETTINGS_PATH } from "./area-settings";
import { AreaTabs, areaTabId } from "./area-tabs";
import { FreeTableMenu } from "./free-table-menu";
import { TableBillActionsMenu } from "./table-bill-actions-menu";
import { TableCard } from "./table-card";
import { TableGroupCard, floorGridClassName } from "./table-group-card";

type EditorState = {
  id?: string;
  name: string;
  seats: string;
  isActive: boolean;
  /** The saved area of an edited table; only a change is sent. */
  savedAreaId: string | null;
  areaId: string | null;
};

function tableSeats(table: Table): number | null {
  return typeof table.seats === "number" ? table.seats : null;
}

import {
  buildReorderUnits,
  reorderVisibleUnits,
  visibleUnitsFor,
  type ReorderUnit,
} from "../table-reorder-order";

export function TablesPageContent() {
  const t = useTranslations("TablesPage");
  const router = useRouter();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const [importOpen, setImportOpen] = useState(false);
  const tables = useListTables({
    businessId,
    enabled: signedIn && Boolean(businessId),
    limit: "all",
  });
  const openBills = useListBills({
    businessId,
    enabled: signedIn && Boolean(businessId),
    status: "OPEN",
    limit: "all",
  });
  const areas = useListTableAreas({
    businessId,
    enabled: signedIn && Boolean(businessId),
  });
  const { areaId, withArea } = useFloorArea();
  const panelId = useId();
  const createTable = useCreateTable({ businessId });
  const updateTable = useUpdateTable({ businessId });
  const deleteTable = useDeleteTable({ businessId });
  const reorderTables = useReorderTables({ businessId });
  const { receiptActions } = useLocalLauncherSettings();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [reorderError, setReorderError] = useState<string | null>(null);
  // Full ordered id list used while reordering, including tables hidden by
  // the active area tab, so a save always sends every table exactly once.
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  // The unit under a pointer drag, if any: the handle keeps pointer capture
  // so moves keep arriving outside the handle itself.
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const dragRef = useRef<{
    key: string;
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  /*
   * `occupied` is remembered from the tap: closing or moving the bill must not
   * turn an open bill menu into the edit/remove dialog of a free table.
   */
  const [menu, setMenu] = useState<{
    tableId: string;
    occupied: boolean;
  } | null>(null);
  const menuTableId = menu?.tableId ?? null;
  const [saleMenuId, setSaleMenuId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const tableRows = useMemo(() => tables.data?.data ?? [], [tables.data?.data]);
  const billRows = useMemo(
    () => openBills.data?.data ?? [],
    [openBills.data?.data],
  );
  const openBillByTable = useMemo(() => billsByTable(billRows), [billRows]);
  const sales = useMemo(
    () =>
      billRows
        .filter(isSaleBill)
        .sort((a, b) => Date.parse(b.openedAt) - Date.parse(a.openedAt)),
    [billRows],
  );
  const menuSale = sales.find((bill) => bill.id === saleMenuId);
  const areaRows = useMemo(() => areas.data?.data ?? [], [areas.data?.data]);
  const areaById = useMemo(() => areasById(areaRows), [areaRows]);
  // Without the area list no tab can be trusted: show every table instead.
  const areasFailed = areas.isError && !areas.data;
  const tabs = useMemo(
    () => (areasFailed ? [] : floorTabs(tableRows, areaRows)),
    [areasFailed, areaRows, tableRows],
  );
  const openTab = selectedTab(tabs, areaId);
  const openAreaId = openTab?.id ?? null;
  const shownTables = useMemo(
    () => tablesOfTab(tableRows, openAreaId),
    [openAreaId, tableRows],
  );
  /** Area line of a card: on "All", or for a group that spans areas. */
  const areaLabel = (members: readonly Table[]) => {
    const names = areaNamesOf(members, areaById);
    return areaRows.length === 0 || (openAreaId !== null && names.length === 1)
      ? null
      : names.map((name) => name ?? t("noArea")).join(" + ");
  };
  /** Members per group, in group order, by the first member still listed. */
  const groups = useMemo(() => {
    const byId = new Map(tableRows.map((table) => [table.id, table]));
    const seen = new Map<string, Table[]>();
    for (const { group } of shownTables)
      if (group && !seen.has(group.id))
        seen.set(
          group.id,
          group.tableIds.flatMap((id) => byId.get(id) ?? []),
        );
    return [...seen];
  }, [shownTables, tableRows]);
  const singleTables = shownTables.filter((table) => !table.group);
  // Units come from every table (not the visible tab) so an area filter can
  // never drop a table from the saved order; visibility only affects rendering.
  const reorderUnits = useMemo(() => buildReorderUnits(tableRows), [tableRows]);
  const shownIds = useMemo(
    () => new Set(shownTables.map((table) => table.id)),
    [shownTables],
  );
  const visibleUnits = useMemo(
    () => visibleUnitsFor(reorderUnits, orderedIds, shownIds),
    [reorderUnits, orderedIds, shownIds],
  );
  const openOptions = (tableId: string) =>
    setMenu({ tableId, occupied: openBillByTable.has(tableId) });
  const menuTable = tableRows.find((table) => table.id === menuTableId) ?? null;
  const menuBill = menuTableId ? openBillByTable.get(menuTableId) : undefined;
  // Waiters take orders too; only the subscription state makes this read-only.
  const accessIsActive = me.data?.businessStatus === "ACTIVE";
  const canWrite = accessIsActive && mayUser(me.data, "TABLES_WRITE");
  const canReorder = accessIsActive && mayUser(me.data, "TABLES_REORDER");
  const canArea = areaPermissions(me.data);
  // Counter work is a till task, not a permission of its own.
  const canStartSale =
    accessIsActive &&
    (me.data?.userRole === "OWNER" || me.data?.userRole === "CASHIER");
  const loading =
    !signedIn ||
    me.isLoading ||
    tables.isLoading ||
    openBills.isLoading ||
    areas.isLoading ||
    reorderTables.isPending;

  const closeMenu = () => setMenu(null);

  if (loading) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (me.isError || tables.isError || openBills.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  // An area deleted meanwhile is no choice any more.
  const editorAreaId =
    editor?.areaId && areaById.has(editor.areaId) ? editor.areaId : null;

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
    // Any `areaId`, even null, needs its own permission: send only a change,
    // and nothing when the areas (and with them the field) are missing.
    const area =
      canArea.assign &&
      areaRows.length > 0 &&
      editorAreaId !== editor.savedAreaId
        ? { areaId: editorAreaId }
        : {};
    try {
      if (editor.id) {
        const input = {
          name,
          seats: seats ?? null,
          isActive: editor.isActive,
          ...area,
        } as UpdateTableRequest;
        await updateTable.mutateAsync({ tableId: editor.id, input });
      } else {
        const input: CreateTableRequest = {
          name,
          ...(seats !== undefined && { seats }),
          ...area,
        };
        await createTable.mutateAsync({ input });
      }
      setEditor(null);
    } catch (error) {
      if (
        area.areaId &&
        error instanceof ApiError &&
        error.code === "NOT_FOUND"
      ) {
        void areas.refetch();
        setFormError(t("areaGone"));
        return;
      }
      setFormError(t(tableActionErrorKey(error, "saveError")));
    }
  };

  const removeTable = async () => {
    if (!deleteId) return;
    setDeleteError(null);
    try {
      await deleteTable.mutateAsync({ tableId: deleteId });
      setDeleteId(null);
    } catch (error) {
      setDeleteError(t(tableActionErrorKey(error, "deleteError")));
    }
  };

  const saveReorder = async () => {
    setReorderError(null);
    try {
      await reorderTables.mutateAsync({
        tableIds:
          reorderMode && orderedIds.length
            ? orderedIds
            : tableRows.map((table) => table.id),
      });
      setReorderMode(false);
    } catch (error) {
      if (error instanceof ApiError && error.code === "CONFLICT") {
        setReorderError(t("orderConflict"));
        return;
      }
      setReorderError(t("orderSaveError"));
    }
  };

  const moveUnit = (unit: ReorderUnit, direction: -1 | 1) => {
    setOrderedIds((current) => {
      const currentVisible = visibleUnitsFor(reorderUnits, current, shownIds);
      const from = currentVisible.findIndex(
        (candidate) => candidate.key === unit.key,
      );
      return reorderVisibleUnits(
        current,
        currentVisible,
        from,
        from + direction,
      );
    });
  };

  // Press-and-hold on the handle starts a pointer drag; moving over another
  // unit reorders live. The 6 px threshold keeps a tap/scroll from reordering.
  const startDrag = (
    unit: ReorderUnit,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (!reorderMode || event.button !== 0) return;
    event.preventDefault();
    dragRef.current = {
      key: unit.key,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (
      !drag.active &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6
    ) {
      return;
    }
    if (!drag.active) {
      drag.active = true;
      setDraggingKey(drag.key);
    }
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-order-unit]");
    const targetKey = target?.dataset.orderUnitKey;
    if (!targetKey || targetKey === drag.key) return;
    setOrderedIds((current) => {
      const currentVisible = visibleUnitsFor(reorderUnits, current, shownIds);
      const from = currentVisible.findIndex(
        (candidate) => candidate.key === drag.key,
      );
      const to = currentVisible.findIndex(
        (candidate) => candidate.key === targetKey,
      );
      if (from < 0 || to < 0) return current;
      return reorderVisibleUnits(current, currentVisible, from, to);
    });
  };

  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDraggingKey(null);
    if (drag && event.currentTarget.hasPointerCapture(drag.pointerId)) {
      event.currentTarget.releasePointerCapture(drag.pointerId);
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
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
          {canStartSale &&
            (["COUNTER", "TAKEAWAY"] as const).map((billType) => (
              <Button
                key={billType}
                type="button"
                size="lg"
                variant="outline"
                className="h-auto min-h-12 whitespace-normal"
                onClick={() =>
                  router.push(
                    withArea(`/tables/${newSaleRouteId(billType)}/order`),
                  )
                }
              >
                {billType === "COUNTER" ? (
                  <Store aria-hidden="true" />
                ) : (
                  <ShoppingBag aria-hidden="true" />
                )}
                {t(`newSale.${billType}`)}
              </Button>
            ))}
          {canWrite && (
            <>
              {canReorder && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  aria-label={t("editOrder")}
                  disabled={reorderTables.isPending || !accessIsActive}
                  onClick={() => {
                    setReorderError(null);
                    setOrderedIds(tableRows.map((t) => t.id));
                    setReorderMode(true);
                  }}
                  className="min-h-12 min-w-12"
                >
                  <ArrowUpDown aria-hidden="true" />
                  <span className="sr-only">{t("editOrder")}</span>
                </Button>
              )}
              <Button
                type="button"
                size="lg"
                className="col-span-2 min-h-12"
                onClick={() => {
                  setFormError(null);
                  setEditor({
                    name: "",
                    seats: "",
                    isActive: true,
                    savedAreaId: null,
                    areaId: openAreaId,
                  });
                }}
              >
                <Plus aria-hidden="true" />
                {t("addTable")}
              </Button>
            </>
          )}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <ShareCodeExportButton kind="tables" businessId={businessId} />
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setImportOpen(true)}
            >
              {t("pasteCode")}
            </Button>
          </div>
        </div>
      </header>

      {importOpen && (
        <ShareCodeImportDialog
          expectedKind="tables"
          businessId={businessId}
          invalidateKeys={[["business", businessId, "tables"]]}
          onClose={() => setImportOpen(false)}
        />
      )}

      {!accessIsActive && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
        />
      )}
      {actionError && <Banner variant="error" title={actionError} />}

      {reorderMode && (
        <section className="min-w-0 rounded-3xl border bg-card p-3 text-card-foreground shadow-sm sm:p-4 mb-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold sm:text-xl">
                {t("orderModeTitle")}
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                {t("orderModeBody")}
              </p>
            </div>
          </div>
          {reorderError && <Banner variant="error" title={reorderError} />}
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => {
                setReorderError(null);
                setOrderedIds([]);
                setReorderMode(false);
              }}
            >
              {t("cancelOrder")}
            </Button>
            <Button
              type="button"
              size="lg"
              disabled={reorderTables.isPending}
              onClick={() => void saveReorder()}
            >
              {reorderTables.isPending ? t("saving") : t("saveOrder")}
            </Button>
          </div>
        </section>
      )}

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
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold sm:text-sm">
              {t("tableCount", { count: tableRows.length })}
            </span>
            {canArea.any && (
              <Button
                type="button"
                variant="outline"
                aria-label={t("manageAreas")}
                className="min-h-11 min-w-11"
                onClick={() => router.push(AREA_SETTINGS_PATH)}
              >
                <Settings2 aria-hidden="true" />
                <span className="max-sm:hidden">{t("manageAreas")}</span>
              </Button>
            )}
          </div>
        </div>

        {areasFailed && (
          <Banner
            variant="warning"
            title={t("areasError")}
            description={t("areasErrorBody")}
            className="mb-3"
          />
        )}
        {tabs.length > 0 && (
          <AreaTabs
            tabs={tabs}
            selectedId={openAreaId}
            panelId={panelId}
            onSelect={openFloorArea}
          />
        )}

        <div
          id={panelId}
          {...(openTab && {
            role: "tabpanel",
            "aria-labelledby": areaTabId(openAreaId),
          })}
        >
          {tableRows.length === 0 && sales.length === 0 && !openTab ? (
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
            <>
              <div className={floorGridClassName}>
                {sales.map((bill) => (
                  <TableCard
                    key={bill.id}
                    table={{
                      name: saleName(bill, t(`saleType.${saleTypeOf(bill)}`)),
                      isActive: true,
                    }}
                    bill={bill}
                    durationAsOf={openBills.dataUpdatedAt}
                    showOptions={accessIsActive}
                    onOpen={() =>
                      router.push(
                        withArea(`/tables/${saleRouteId(bill.id)}/order`),
                      )
                    }
                    onOptions={() => setSaleMenuId(bill.id)}
                  />
                ))}
                {reorderMode ? (
                  visibleUnits.map((unit) => {
                    const index = visibleUnits.findIndex(
                      (candidate) => candidate.key === unit.key,
                    );
                    const label =
                      unit.kind === "group"
                        ? unit.members.map((member) => member.name).join(" + ")
                        : unit.table.name;
                    return (
                      <div
                        key={unit.key}
                        data-order-unit
                        data-order-unit-key={unit.key}
                        className="relative"
                      >
                        <div className="mb-1 flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={t("dragTable", { name: label })}
                            title={t("dragTable", { name: label })}
                            onPointerDown={(event) => startDrag(unit, event)}
                            onPointerMove={moveDrag}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                            style={{ touchAction: "none" }}
                            className="grid size-11 cursor-grab place-items-center rounded-xl text-muted-foreground active:cursor-grabbing"
                          >
                            <GripVertical
                              aria-hidden="true"
                              className="size-5"
                            />
                          </button>
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={t("moveUp", { name: label })}
                            disabled={index <= 0 || draggingKey !== null}
                            className="min-h-11 min-w-11"
                            onClick={() => moveUnit(unit, -1)}
                          >
                            <ChevronUp aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={t("moveDown", { name: label })}
                            disabled={
                              index < 0 ||
                              index >= visibleUnits.length - 1 ||
                              draggingKey !== null
                            }
                            className="min-h-11 min-w-11"
                            onClick={() => moveUnit(unit, 1)}
                          >
                            <ChevronDown aria-hidden="true" />
                          </Button>
                        </div>
                        {unit.kind === "group" ? (
                          <TableGroupCard
                            tables={unit.members}
                            area={areaLabel(unit.members)}
                            bill={openBillByTable.get(unit.members[0]!.id)}
                            durationAsOf={openBills.dataUpdatedAt}
                            showOptions={false}
                            onOpen={() => {}}
                            onOptions={() => {}}
                          />
                        ) : (
                          <TableCard
                            table={unit.table}
                            area={areaLabel([unit.table])}
                            bill={openBillByTable.get(unit.table.id)}
                            durationAsOf={openBills.dataUpdatedAt}
                            showOptions={false}
                            onOpen={() => {}}
                            onOptions={() => {}}
                          />
                        )}
                      </div>
                    );
                  })
                ) : (
                  <>
                    {/* Linked tables come first and take one cell per member. */}
                    {groups.map(([groupId, members]) => (
                      <TableGroupCard
                        key={groupId}
                        tables={members}
                        area={areaLabel(members)}
                        bill={openBillByTable.get(members[0]!.id)}
                        durationAsOf={openBills.dataUpdatedAt}
                        showOptions={accessIsActive}
                        onOpen={(tableId) =>
                          router.push(withArea(`/tables/${tableId}/order`))
                        }
                        onOptions={() => openOptions(members[0]!.id)}
                      />
                    ))}
                    {singleTables.map((table) => (
                      <TableCard
                        key={table.id}
                        table={table}
                        area={areaLabel([table])}
                        bill={openBillByTable.get(table.id)}
                        durationAsOf={openBills.dataUpdatedAt}
                        // Waiters too: they may merge and separate tables.
                        showOptions={accessIsActive}
                        onOpen={() =>
                          router.push(withArea(`/tables/${table.id}/order`))
                        }
                        onOptions={() => openOptions(table.id)}
                      />
                    ))}
                  </>
                )}
              </div>
              {shownTables.length === 0 && openTab && (
                <EmptyState
                  icon={Armchair}
                  title={t("areaEmptyTitle")}
                  description={t("areaEmptyBody")}
                />
              )}
            </>
          )}
        </div>
      </section>

      {menu?.occupied && menuBill && menuTable && accessIsActive && (
        <TableBillActionsMenu
          bill={menuBill}
          table={menuTable}
          tables={tableRows}
          openBills={billRows}
          me={me.data}
          businessId={businessId}
          open
          onOpenChange={closeMenu}
          showPrint={receiptActions}
          onPrint={setReceipt}
          onPrintFailed={() => setActionError(t("paidButPrintFailed"))}
          onActionComplete={closeMenu}
        />
      )}

      {menuSale && accessIsActive && (
        <TableBillActionsMenu
          bill={menuSale}
          table={null}
          tables={tableRows}
          openBills={billRows}
          me={me.data}
          businessId={businessId}
          open
          onOpenChange={() => setSaleMenuId(null)}
          showPrint={receiptActions}
          onPrint={setReceipt}
          onPrintFailed={() => setActionError(t("paidButPrintFailed"))}
          onActionComplete={() => setSaleMenuId(null)}
        />
      )}

      <ReceiptPrintSheet receipt={receipt} />

      {menuTable && !menu?.occupied && accessIsActive && (
        <FreeTableMenu
          table={menuTable}
          tables={tableRows}
          openBills={billRows}
          me={me.data}
          businessId={businessId}
          onClose={closeMenu}
          onEdit={() => {
            setFormError(null);
            const menuArea = areaOf(menuTable, areaById);
            setEditor({
              id: menuTable.id,
              name: menuTable.name,
              seats: tableSeats(menuTable)?.toString() ?? "",
              isActive: menuTable.isActive,
              savedAreaId: menuArea?.id ?? null,
              areaId: menuArea?.id ?? null,
            });
            closeMenu();
          }}
          onDelete={() => {
            setDeleteError(null);
            setDeleteId(menuTable.id);
            closeMenu();
          }}
        />
      )}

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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                {areaRows.length > 0 && canArea.assign && (
                  <label className="flex flex-col gap-2 text-base font-medium sm:col-span-2">
                    {t("areaLabel")}
                    <select
                      value={editorAreaId ?? ""}
                      onChange={(event) =>
                        setEditor({
                          ...editor,
                          areaId: event.target.value || null,
                        })
                      }
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">{t("noArea")}</option>
                      {areaRows.map((area) => (
                        <option key={area.id} value={area.id}>
                          {area.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {areaRows.length > 0 && !canArea.assign && !editor.id && (
                  <p className="text-base text-muted-foreground sm:col-span-2">
                    {t("areaKept")}
                  </p>
                )}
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
          {deleteError && <Banner variant="error" title={deleteError} />}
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
