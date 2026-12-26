/*
 * Order screen of one table or sale, built for a waiter holding a phone.
 *
 * Opening the screen changes nothing on the backend. Taps build a local draft
 * and Save sends it: a free table gets its bill at that moment, so a table
 * that was only looked at stays free. An occupied table shows its saved lines
 * and the draft holds the increases, decreases and removals.
 *
 * A counter or takeaway sale has no table: it starts under `/tables/new-…` and
 * gets the address of its bill once it is saved (see order-target.ts).
 *
 * Phone: products with a sticky order bar; the order opens as a bottom sheet.
 * From md: products and the order side by side; from lg the categories become
 * a third column. Payment has its own screen; the other bill actions are in
 * the "…" menu.
 */
"use client";

import { useOrderSettings } from "@/features/orders/hooks/use-order-settings";
import { useCreateTableRequest } from "@/features/requests/hooks/use-create-table-request";
import type { CreateTableRequestInput } from "@/features/requests/types";
import { createReplayGuard } from "@/lib/api/replay-guard";
import { WaitingOrderItems } from "./waiting-order-items";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronUp, MoreHorizontal, Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { LiveDuration } from "@/components/live-duration";
import { BillPrintStatusStrip } from "@/features/printing/components/bill-print-status-strip";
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
import { useMe } from "@/features/auth/hooks/use-me";
import { billOpenerName } from "@/features/bills/bill-display";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { useLookupProductByBarcode } from "@/features/menu/hooks/use-get-product-by-barcode";
import { useListAllProducts } from "@/features/menu/hooks/use-list-all-products";
import { useListCategories } from "@/features/menu/hooks/use-list-categories";
import { mayUser } from "@/features/permissions/may-user";
import { ReceiptPrintSheet } from "@/features/receipts/components/receipt-print-sheet";
import { useCreateReceipt } from "@/features/receipts/hooks/use-create-receipt";
import { useLocalLauncherSettings } from "@/features/settings/hooks/use-local-launcher-settings";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import type { Receipt } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useSessionState } from "@/lib/session/use-session-state";
import { useFloorArea } from "../hooks/use-floor-area";
import { useListTables } from "../hooks/use-list-tables";
import { useOrderTarget } from "../hooks/use-order-target";
import { useSaveTableOrder } from "../hooks/use-save-table-order";
import {
  EMPTY_ORDER_DRAFT,
  addProduct,
  buildOrderLines,
  canDecrease,
  decreaseLine,
  estimatePendingKurus,
  isDraftEmpty,
  removeLine,
  setPendingNote,
  undoRemoval,
  type OrderDraft,
  type OrderLine,
  type OrderProduct,
} from "../order-draft";
import { parseOrderTarget, saleRouteId } from "../order-target";
import { LinkedTableNames } from "./linked-table-names";
import { OrderCatalog } from "./order-catalog";
import { OrderPanel } from "./order-panel";
import { TableBillActionsMenu } from "./table-bill-actions-menu";

type Notice = { variant: "error" | "success"; text: string };

/** Characters a product barcode can contain; the backend checks the rest. */
const BARCODE_PATTERN = /^[\w.-]{1,64}$/;

function saveErrorKey(error: unknown) {
  if (!(error instanceof ApiError)) return "saveError" as const;
  switch (error.code) {
    case "VERSION_CONFLICT":
      return "versionConflict" as const;
    case "PRODUCT_INACTIVE":
      return "productInactive" as const;
    case "TABLE_OCCUPIED":
      return "tableOccupied" as const;
    case "TABLE_INACTIVE":
      return "tableInactive" as const;
    case "BILL_NOT_OPEN":
      return "billNotOpen" as const;
    case "ORDER_APPROVAL_REQUIRED":
      return "approvalRequired" as const;
    case "CONFLICT":
      return "paidConflict" as const;
    case "OUTSIDE_WORKING_HOURS":
      return "outsideHours" as const;
    default:
      return error.status === 403
        ? ("writeDenied" as const)
        : ("saveError" as const);
  }
}

export function OrderEntryPageContent({ tableId }: { tableId: string }) {
  const t = useTranslations("OrderEntryPage");
  const locale = useLocale();
  const router = useRouter();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const enabled = signedIn && Boolean(businessId);
  const { withArea } = useFloorArea();
  const { barcodeEnabled, receiptActions } = useLocalLauncherSettings();

  const routeTarget = parseOrderTarget(tableId);
  /** The bill of a new sale whose products could not all be saved yet. */
  const [openedBillId, setOpenedBillId] = useState<string | null>(null);
  const target = useOrderTarget(
    routeTarget.kind === "newSale" && openedBillId
      ? { kind: "sale", billId: openedBillId }
      : routeTarget,
    { businessId, enabled },
  );
  const products = useListAllProducts({ businessId, enabled });
  const categories = useListCategories({
    businessId,
    enabled,
    isActive: true,
    limit: 200,
  });
  const saveOrder = useSaveTableOrder({ businessId });
  const createReceipt = useCreateReceipt({ businessId });
  const orderSettings = useOrderSettings({ businessId, enabled });
  const createRequest = useCreateTableRequest({ businessId });
  const [approvalAttempt] = useState(createReplayGuard);
  const lookupBarcode = useLookupProductByBarcode({ businessId });

  const [draft, setDraft] = useState(EMPTY_ORDER_DRAFT);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [printReceipt, setPrintReceipt] = useState<Receipt | null>(null);
  /** Where to go once the user confirms losing the unsaved changes. */
  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);

  // The menu needs the whole floor; load it only when the menu is opened.
  const allTables = useListTables({
    businessId,
    enabled: enabled && menuOpen,
    limit: "all",
  });
  const allBills = useListBills({
    businessId,
    enabled: enabled && menuOpen,
    status: "OPEN",
    limit: "all",
  });

  const { bill, table } = target;
  const opener = billOpenerName(bill);
  const lines = useMemo(
    () => buildOrderLines(bill?.items ?? [], draft),
    [bill?.items, draft],
  );
  const productById = useMemo(
    () => new Map((products.data ?? []).map((item) => [item.id, item])),
    [products.data],
  );
  const quantityByProduct = useMemo(() => {
    const quantities = new Map<string, number>();
    for (const line of lines) {
      if (!line.productId || line.quantity === 0) continue;
      quantities.set(
        line.productId,
        (quantities.get(line.productId) ?? 0) + line.quantity,
      );
    }
    return quantities;
  }, [lines]);
  const discountedItemIds = useMemo(
    () =>
      new Set(
        (bill?.discounts ?? []).map((item) => item.billItemId as unknown),
      ) as ReadonlySet<string>,
    [bill?.discounts],
  );

  const dirty = !isDraftEmpty(draft);
  const saving = saveOrder.isPending || createRequest.isPending;
  // With the setting off, only whoever handles requests orders directly.
  const needsApproval =
    orderSettings.data?.autoAcceptOrders === false &&
    !mayUser(me.data, "TABLE_REQUESTS_HANDLE");

  const leaveTo = useCallback(
    (target: string) => {
      if (saving) return;
      if (dirty) setLeaveTarget(target);
      else router.push(target);
    },
    [dirty, router, saving],
  );

  /*
   * One wrong tap on the dock must not throw an order away. The dock belongs
   * to the app shell, so its links are caught before the router sees them.
   */
  useEffect(() => {
    if (!dirty) return;
    const handleDockClick = (event: MouseEvent) => {
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("[data-os-dock] a")
          : null;
      if (!link || link.getAttribute("href")?.includes("#")) return;
      event.preventDefault();
      event.stopPropagation();
      // The router adds the locale itself; passing it twice ends in a 404.
      leaveTo(link.pathname.replace(`/${locale}/`, "/"));
    };
    const handleUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    document.addEventListener("click", handleDockClick, true);
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      document.removeEventListener("click", handleDockClick, true);
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [dirty, leaveTo, locale]);

  if (me.isError || target.isError || products.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }
  if (!target.isReady || !products.data) {
    return <PosOsLoader label={t("loading")} />;
  }

  const title = target.name;
  const accessIsActive = me.data?.businessStatus === "ACTIVE";
  // Offered by permission; the backend still answers 403.
  const canPay = accessIsActive && mayUser(me.data, "BILLS_PAYMENT");
  const canPrint = accessIsActive && mayUser(me.data, "RECEIPTS_CREATE");
  const usable =
    bill !== null || (table?.isActive ?? routeTarget.kind === "newSale");
  const canAdd = needsApproval
    ? mayUser(me.data, "TABLE_REQUESTS_CREATE")
    : mayUser(me.data, "BILLS_ADD_ITEMS") &&
      (bill !== null || mayUser(me.data, "BILLS_OPEN"));
  // Lines that were never saved may always be taken back.
  const canRemoveSaved = mayUser(me.data, "BILLS_REMOVE_ITEMS");
  const permitted = canAdd || (bill !== null && canRemoveSaved);
  const canEdit = accessIsActive && usable && permitted;

  const currency = bill?.currency ?? products.data[0]?.currency ?? "TRY";
  const totalKurus =
    (bill?.totalKurus ?? 0) + (dirty ? estimatePendingKurus(lines) : 0);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  const change = (update: (current: OrderDraft) => OrderDraft) => {
    setNotice(null);
    setDraft(update);
  };
  const pick = (product: OrderProduct) =>
    change((current) => addProduct(current, product));

  const canIncrease = (line: OrderLine) =>
    line.pendingQuantity < 0 ||
    (canAdd &&
      (line.savedQuantity === 0 ||
        (line.productId !== null && productById.has(line.productId))));
  const increase = (line: OrderLine) => {
    if (line.pendingQuantity < 0) {
      change((current) => undoRemoval(current, line.key));
      return;
    }
    // New units cost today's price, even when the saved line is older.
    const product: OrderProduct = productById.get(line.productId ?? "") ?? {
      id: line.productId ?? "",
      name: line.productName,
      unitPriceKurus: line.unitPriceKurus,
    };
    change((current) => addProduct(current, product, line.note));
  };

  const handleBarcode = async (code: string): Promise<boolean> => {
    const fail = (
      key: "barcodeNotFound" | "barcodeInactive" | "barcodeError",
    ) => {
      setNotice({ variant: "error", text: t(key) });
      return false;
    };
    if (!BARCODE_PATTERN.test(code)) return fail("barcodeNotFound");
    let product = products.data.find((item) => item.barcodes.includes(code));
    if (!product) {
      // Barcodes attached after the catalog was loaded are only known there.
      try {
        product = await lookupBarcode.mutateAsync(code);
      } catch (error) {
        const unknown =
          error instanceof ApiError &&
          (error.status === 404 || error.status === 400);
        return fail(unknown ? "barcodeNotFound" : "barcodeError");
      }
    }
    if (!product.isActive) return fail("barcodeInactive");
    pick(product);
    setNotice({
      variant: "success",
      text: t("productAdded", { name: product.name }),
    });
    return true;
  };

  /** Sends the new products as an order request; nothing reaches the bill. */
  const sendForApproval = async () => {
    const additions = Object.values(draft.additions);
    const input: CreateTableRequestInput = {
      type: "ADD_ITEMS",
      ...(bill
        ? { billId: bill.id, ...(table && { tableId: table.id }) }
        : table
          ? { tableId: table.id }
          : routeTarget.kind === "newSale" && {
              billType: routeTarget.billType,
            }),
      items: additions.map((addition) => ({
        productId: addition.productId,
        quantity: addition.quantity,
        ...(addition.note && { note: addition.note }),
      })),
    };
    await approvalAttempt(JSON.stringify(input), undefined, (idempotencyKey) =>
      createRequest.mutateAsync({ input, idempotencyKey }),
    );
    setDraft((current) => ({ ...current, additions: {} }));
  };

  const handleSave = async () => {
    if (!dirty || saving) return;
    setNotice(null);
    if (needsApproval && Object.keys(draft.additions).length > 0) {
      try {
        await sendForApproval();
        // Lines taken off the bill still need to be saved the normal way.
        if (bill && Object.keys(draft.removals).length > 0) {
          await saveOrder.mutateAsync({
            tableId: table ? table.id : null,
            bill,
            draft: { ...draft, additions: {} },
            onProgress: setDraft,
          });
        }
        setNotice({ variant: "success", text: t("sentForApproval") });
      } catch (error) {
        setNotice({ variant: "error", text: t(saveErrorKey(error)) });
      }
      setSheetOpen(false);
      return;
    }
    try {
      const saved = await saveOrder.mutateAsync({
        tableId: table ? table.id : null,
        ...(routeTarget.kind === "newSale" && {
          saleType: routeTarget.billType,
          onOpened: (opened) => setOpenedBillId(opened.id),
        }),
        bill,
        draft,
        onProgress: setDraft,
      });
      if (routeTarget.kind === "newSale" && saved) {
        // This page can stay mounted; the next new sale must start empty.
        setOpenedBillId(null);
        setSheetOpen(false);
        router.replace(withArea(`/tables/${saleRouteId(saved.id)}/order`));
        return;
      }
      setNotice({ variant: "success", text: t("saved") });
    } catch (error) {
      // The setting changed meanwhile: keep the draft and offer to send it.
      if (error instanceof ApiError && error.code === "ORDER_APPROVAL_REQUIRED")
        void orderSettings.refetch();
      setNotice({ variant: "error", text: t(saveErrorKey(error)) });
    }
    // The notice is on the page itself, which the sheet covers.
    setSheetOpen(false);
  };

  const handlePrint = async () => {
    if (!bill || createReceipt.isPending) return;
    setNotice(null);
    try {
      setPrintReceipt(
        await createReceipt.mutateAsync({
          billId: bill.id,
          kind: "BILL_SUMMARY",
        }),
      );
    } catch (error) {
      setNotice({
        variant: "error",
        text: t(
          error instanceof ApiError && error.status === 403
            ? "writeDenied"
            : "printError",
        ),
      });
    }
  };

  const panel = (
    <OrderPanel
      lines={lines}
      currency={currency}
      totalKurus={totalKurus}
      dirty={dirty}
      canEdit={canEdit}
      saving={saving}
      emptyBill={bill !== null}
      canIncrease={canIncrease}
      canRemove={(line) => line.savedQuantity === 0 || canRemoveSaved}
      canDecrease={(line) =>
        (line.pendingQuantity > 0 || canRemoveSaved) &&
        canDecrease(
          line,
          productById.get(line.productId ?? ""),
          discountedItemIds,
        )
      }
      onIncrease={increase}
      onDecrease={(line) => change((current) => decreaseLine(current, line))}
      onRemove={(line) => change((current) => removeLine(current, line))}
      onNote={(line, note) =>
        change((current) => setPendingNote(current, line.key, note))
      }
      onSave={() => void handleSave()}
      needsApproval={needsApproval}
      waiting={
        businessId && mayUser(me.data, "TABLE_REQUESTS_READ") ? (
          <WaitingOrderItems
            businessId={businessId}
            tableId={table?.id ?? null}
            billId={bill?.id ?? null}
          />
        ) : null
      }
      onContinueToPayment={
        canPay && bill && bill.items.length > 0 && !dirty
          ? () => router.push(withArea(`/tables/${tableId}/pay`))
          : undefined
      }
    />
  );

  return (
    <main
      data-order-entry="true"
      className="mx-auto flex min-h-full w-full max-w-[1600px] min-w-0 flex-col px-3 pt-3 md:h-full md:gap-3 md:px-4"
    >
      <header className="flex min-w-0 shrink-0 items-center gap-2">
        <Button
          type="button"
          size="icon-lg"
          variant="outline"
          className="rounded-2xl"
          aria-label={t("back")}
          disabled={saving}
          onClick={() => leaveTo(withArea("/tables"))}
        >
          <ArrowLeft aria-hidden="true" className="size-6" />
        </Button>
        <div className="min-w-0 flex-1 px-1">
          <h1 className="truncate text-xl leading-tight font-semibold sm:text-2xl">
            {table?.group ? <LinkedTableNames name={title} /> : title}
          </h1>
          <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            {bill ? (
              <>
                {opener && (
                  <>
                    <span className="truncate">{opener}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                {typeof bill.openDurationSeconds === "number" && (
                  <LiveDuration
                    seconds={bill.openDurationSeconds}
                    asOf={target.asOf}
                  />
                )}
              </>
            ) : (
              t("newOrder")
            )}
          </p>
        </div>
        {canPrint && receiptActions && (
          <Button
            type="button"
            size="icon-lg"
            variant="outline"
            // Phones have no room for it; there it is in the "…" menu.
            className="hidden rounded-2xl md:inline-flex"
            aria-label={t("print")}
            title={t("print")}
            // A receipt shows the saved bill, so unsaved changes come first.
            disabled={
              !bill ||
              bill.items.length === 0 ||
              dirty ||
              saving ||
              createReceipt.isPending
            }
            onClick={() => void handlePrint()}
          >
            <Printer aria-hidden="true" className="size-6" />
          </Button>
        )}
        {accessIsActive && bill && (
          <Button
            type="button"
            size="icon-lg"
            variant="outline"
            className="rounded-2xl"
            aria-label={t("tableActions")}
            disabled={dirty || saving}
            onClick={() => setMenuOpen(true)}
          >
            <MoreHorizontal aria-hidden="true" className="size-6" />
          </Button>
        )}
      </header>
      <BillPrintStatusStrip businessId={businessId} billId={bill?.id ?? null} />
      <BillPrintStatusStrip businessId={businessId} billId={bill?.id ?? null} />

      {!canEdit && (
        <Banner
          variant="warning"
          title={t(
            !accessIsActive
              ? "readOnly"
              : usable
                ? "noPermission"
                : table
                  ? "tableInactive"
                  : "saleClosed",
          )}
          className="mt-3 shrink-0 md:mt-0"
        />
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 md:flex-row">
        <OrderCatalog
          products={products.data}
          categories={categories.data?.data ?? []}
          quantityByProduct={quantityByProduct}
          barcodeEnabled={barcodeEnabled}
          disabled={!canEdit || !canAdd || saving}
          onPick={pick}
          onBarcode={handleBarcode}
        />
        <aside
          aria-label={t("order")}
          className="hidden min-h-0 w-[20rem] shrink-0 flex-col rounded-3xl border bg-card p-3 shadow-sm md:flex xl:w-[24rem]"
        >
          {panel}
        </aside>
      </div>

      {/* Results appear next to the thumb, so they are visible at any scroll
          position. From sm the bar has no background, because the page shows
          beside the floating dock below it. From md only the notice remains. */}
      <div
        data-order-bar="true"
        className={cn(
          "sticky bottom-0 z-30 -mx-3 mt-auto flex shrink-0 flex-col gap-2 border-t bg-background/95 px-3 py-2 backdrop-blur sm:border-0 sm:bg-transparent sm:backdrop-blur-none md:mx-0 md:p-0",
          !notice && "md:hidden",
        )}
      >
        {notice && <Banner variant={notice.variant} title={notice.text} />}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            aria-label={t("showOrder")}
            onClick={() => setSheetOpen(true)}
            className="flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-2xl border bg-card px-3 text-left active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-muted-foreground">
                {t("lineCount", { count: itemCount })}
              </span>
              <span className="block truncate text-base leading-tight font-bold tabular-nums">
                {dirty && "≈ "}
                {formatMoney(totalKurus, currency, locale)}
              </span>
            </span>
            <ChevronUp aria-hidden="true" className="size-5 shrink-0" />
          </button>
          {canEdit && (
            <Button
              type="button"
              size="lg"
              className="h-14 rounded-2xl px-5 text-lg font-semibold"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
            >
              {saving ? t("saving") : t("save")}
            </Button>
          )}
        </div>
      </div>

      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent
          closeLabel={t("close")}
          className="flex h-[85dvh] flex-col overflow-hidden rounded-t-3xl md:hidden"
        >
          <DialogHeader className="shrink-0 pr-12">
            <DialogTitle className="line-clamp-2 text-xl leading-tight font-semibold">
              {title}
            </DialogTitle>
            <DialogDescription>
              {t("lineCount", { count: itemCount })}
            </DialogDescription>
          </DialogHeader>
          {panel}
        </DialogContent>
      </Dialog>

      <Dialog
        open={leaveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setLeaveTarget(null);
        }}
      >
        <DialogContent closeLabel={t("close")}>
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl leading-tight font-semibold">
              {t("leaveTitle")}
            </DialogTitle>
            <DialogDescription className="text-base">
              {t("leaveBody")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              size="lg"
              variant="destructive"
              onClick={() => {
                if (!leaveTarget) return;
                // The page can stay mounted in the background; without this
                // the discarded products would be back on the next visit.
                setDraft(EMPTY_ORDER_DRAFT);
                setOpenedBillId(null);
                setLeaveTarget(null);
                router.push(leaveTarget);
              }}
            >
              {t("leaveDiscard")}
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => setLeaveTarget(null)}
            >
              {t("leaveStay")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {menuOpen && bill && accessIsActive && (
        <TableBillActionsMenu
          bill={bill}
          table={table}
          tables={allTables.data?.data ?? (table ? [table] : [])}
          openBills={allBills.data?.data ?? [bill]}
          me={me.data}
          businessId={businessId}
          open
          onOpenChange={setMenuOpen}
          showPrint={receiptActions}
          onPrint={setPrintReceipt}
          onPrintFailed={() =>
            setNotice({ variant: "error", text: t("printError") })
          }
          // Moving, transferring or cancelling frees this table: back to the floor.
          onActionComplete={() => router.push(withArea("/tables"))}
        />
      )}
      <ReceiptPrintSheet receipt={printReceipt} />
    </main>
  );
}
