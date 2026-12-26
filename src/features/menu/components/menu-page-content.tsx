"use client";

import { FileUp, ScanBarcode, Share2 } from "lucide-react";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { cn } from "@/lib/utils";
import { Banner } from "@/components/banner";
import { ProductImage } from "@/components/product-image";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSessionState } from "@/lib/session/use-session-state";
import { useRouter } from "@/i18n/navigation";
import { useMe } from "@/features/auth/hooks/use-me";
import { menuKeys } from "../keys";
import { mayUser } from "@/features/permissions/may-user";
import {
  detailsInput,
  newDetails,
  detailsOf,
  NO_DETAILS,
  ProductDetailsFields,
} from "./product-details-fields";
import type { ProductDetails } from "@/features/public-menu/types";
import { ProductImportDialog } from "./product-import-dialog";
import { ShareCodeDialog } from "@/features/share-codes/components/share-code-dialog";
import { CameraBarcodeScanner } from "@/features/bills/components/camera-barcode-scanner";
import { useListStations } from "@/features/printing/hooks/printing-hooks";
import { useListCategories } from "@/features/menu/hooks/use-list-categories";
import { useCreateCategory } from "@/features/menu/hooks/use-create-category";
import { useUpdateCategory } from "@/features/menu/hooks/use-update-category";
import { useDeleteCategory } from "@/features/menu/hooks/use-delete-category";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { useCreateProduct } from "@/features/menu/hooks/use-create-product";
import { useUpdateProduct } from "@/features/menu/hooks/use-update-product";
import { useDeleteProduct } from "@/features/menu/hooks/use-delete-product";
import { useAttachProductBarcode } from "@/features/menu/hooks/use-attach-product-barcode";
import { useDetachProductBarcode } from "@/features/menu/hooks/use-detach-product-barcode";
import { ApiError } from "@/lib/api/client";
import { MoneyInput } from "./money-input";
import { ProductImageManager } from "./product-image-manager";

type CategoryStatus = "all" | "active" | "inactive";

type CategoryEditor = {
  id: string | null;
  name: string;
  stationId: string | null;
  isActive: boolean;
};

type ProductEditor = {
  id: string | null;
  details: ProductDetails;
  name: string;
  priceLira: string;
  vatRatePercent: number;
  categoryId: string | null;
  stationId: string | null;
  trackStock: boolean;
  stockQuantity: number;
  lowStockThreshold: number | null;
  isActive: boolean;
};

function hasValidBarcodeShape(value: string): boolean {
  const code = value.trim();
  if (/^[A-Za-z0-9]+$/.test(code) && !/^\d+$/.test(code))
    return code.length <= 64;
  if (!/^\d+$/.test(code) || ![8, 12, 13].includes(code.length)) return false;
  const digits = code.split("").map(Number);
  const check = digits.pop();
  if (check === undefined) return false;
  const sum = digits.reduce(
    (total, digit, index) =>
      total + digit * (index % 2 === digits.length % 2 ? 3 : 1),
    0,
  );
  return (10 - (sum % 10)) % 10 === check;
}

function parsePriceLira(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(",", ".");
  const parts = normalized.split(".");
  const integerPart = parseInt(parts[0], 10);
  if (!Number.isInteger(integerPart) || integerPart < 0) return null;
  let fractionalPart = 0;
  if (parts[1] !== undefined) {
    const frac = parts[1].padEnd(2, "0").slice(0, 2);
    fractionalPart = parseInt(frac, 10);
    if (!Number.isInteger(fractionalPart)) return null;
  }
  return integerPart * 100 + fractionalPart;
}

function formatMoney(
  amountKurus: number,
  currency: string,
  locale: string,
): string {
  if (!Number.isInteger(amountKurus)) {
    throw new RangeError("Money amounts must be integer kurus.");
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amountKurus / 100);
}

function isAccessReadOnlyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ACCESS_READ_ONLY"
  );
}

function getCategoryId(cat: { categoryId: unknown }): string | null {
  const val = cat.categoryId;
  if (val === null || val === undefined) return null;
  // schema quirk: Record<string, never> | null at compile time, but string at runtime
  return val as unknown as string;
}

export function MenuPageContent() {
  const t = useTranslations("MenuPage");
  const locale = useLocale();
  const router = useRouter();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const shareT = useTranslations("ShareCodes");
  const businessStatus = me.data?.businessStatus ?? null;
  const canWrite =
    businessStatus === "ACTIVE" && mayUser(me.data, "CATALOG_WRITE");
  const canShareOut = mayUser(me.data, "SHARE_CODES_CREATE");
  const canShareIn = canWrite && mayUser(me.data, "SHARE_CODES_IMPORT");

  const [categoryFilter, setCategoryFilter] = useState<CategoryStatus>("all");
  const [productFilterActive, setProductFilterActive] =
    useState<CategoryStatus>("all");
  const [productFilterCategory, setProductFilterCategory] = useState<
    string | null
  >(null);

  const [catEditor, setCatEditor] = useState<CategoryEditor | null>(null);
  const [prodEditor, setProdEditor] = useState<ProductEditor | null>(null);
  const [barcodeDraft, setBarcodeDraft] = useState("");
  const [barcodeError, setBarcodeError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const importT = useTranslations("ProductImport");
  const [importOpen, setImportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const [loading, setLoading] = useState({ cat: false, prod: false });
  const [error, setError] = useState<string | null>(null);

  // Hooks - list queries with server-side filtering
  const catIsActive =
    categoryFilter === "all" ? undefined : categoryFilter === "active";
  const prodIsActive =
    productFilterActive === "all"
      ? undefined
      : productFilterActive === "active";
  const prodCategoryId = productFilterCategory;

  const {
    data: catListData,
    isLoading: catListLoading,
    isError: catListError,
  } = useListCategories({ businessId, limit: 100, isActive: catIsActive });
  const stationsQuery = useListStations({
    businessId,
    includeArchived: true,
    enabled: signedIn && Boolean(businessId),
  });
  const allStations = stationsQuery.data?.data ?? [];
  const activeStations = allStations.filter((s) => !s.archivedAt);
  const stationById = new Map(allStations.map((s) => [s.id, s]));
  const formatStationName = (
    stationId: string | null | undefined,
    legacyStation?: string,
  ) => {
    if (stationId) {
      const found = stationById.get(stationId);
      if (found) {
        return found.archivedAt
          ? t("archivedStation", { name: found.name })
          : found.name;
      }
      return t("noStation");
    }
    if (legacyStation === "KITCHEN") return t("kitchen");
    if (legacyStation === "BAR") return t("bar");
    return t("none");
  };
  const {
    data: prodListData,
    isLoading: prodListLoading,
    isError: prodListError,
  } = useListProducts({
    businessId,
    limit: 100,
    isActive: prodIsActive,
    categoryId: prodCategoryId as string | undefined,
  });

  const { mutateAsync: createCatMutate, isPending: createCatPending } =
    useCreateCategory({ businessId });
  const { mutateAsync: updateCatMutate, isPending: updateCatPending } =
    useUpdateCategory({ businessId });
  const { mutateAsync: deleteCatMutate } = useDeleteCategory({ businessId });
  const { mutateAsync: createProdMutate, isPending: createProdPending } =
    useCreateProduct({ businessId });
  const { mutateAsync: updateProdMutate, isPending: updateProdPending } =
    useUpdateProduct({ businessId });
  const { mutateAsync: deleteProdMutate } = useDeleteProduct({ businessId });
  const { mutateAsync: attachBarcodeMutate, isPending: attachBarcodePending } =
    useAttachProductBarcode({ businessId });
  const { mutateAsync: detachBarcodeMutate, isPending: detachBarcodePending } =
    useDetachProductBarcode({ businessId });

  const catRows = catListData?.data ?? [];
  const prodRows = prodListData?.data ?? [];
  const currentProd = prodEditor
    ? prodRows.find((p) => p.id === prodEditor.id)
    : null;
  const currentProdImageUrl = currentProd?.imageUrl as string | null;

  // --- Category CRUD ---

  const handleCreateCategory = async () => {
    if (!catEditor || !catEditor.name.trim()) {
      setError(t("validation.nameRequired"));
      return;
    }
    setLoading((s) => ({ ...s, cat: true }));
    setError(null);
    try {
      await createCatMutate({
        input: {
          name: catEditor.name.trim(),
          stationId: catEditor.stationId,
        },
      });
      setCatEditor({ id: null, name: "", stationId: null, isActive: true });
      setLoading((s) => ({ ...s, cat: false }));
      toast.add({
        title: t("saved"),
        description: t("categoryCreated"),
        type: "success",
      });
    } catch (err: unknown) {
      setError(isAccessReadOnlyError(err) ? t("writeDenied") : t("saveFailed"));
      setLoading((s) => ({ ...s, cat: false }));
    }
  };

  const handleUpdateCategory = async () => {
    if (!catEditor || !catEditor.name.trim()) {
      setError(t("validation.nameRequired"));
      return;
    }
    setLoading((s) => ({ ...s, cat: true }));
    setError(null);
    try {
      await updateCatMutate({
        categoryId: catEditor.id ?? "",
        input: {
          name: catEditor.name.trim(),
          stationId: catEditor.stationId,
          isActive: catEditor.isActive,
        },
      });
      setCatEditor({ id: null, name: "", stationId: null, isActive: true });
      setLoading((s) => ({ ...s, cat: false }));
      toast.add({
        title: t("saved"),
        description: t("categoryUpdated"),
        type: "success",
      });
    } catch (err: unknown) {
      setError(isAccessReadOnlyError(err) ? t("writeDenied") : t("saveFailed"));
      setLoading((s) => ({ ...s, cat: false }));
    }
  };

  const handleDeleteCategory = async (id: string) => {
    setError(null);
    try {
      await deleteCatMutate({ categoryId: id });
      setCatEditor(null);
      toast.add({
        title: t("saved"),
        description: t("categoryDeleted"),
        type: "success",
      });
    } catch (err: unknown) {
      setError(
        isAccessReadOnlyError(err) ? t("writeDenied") : t("deleteFailed"),
      );
    }
  };

  // --- Product CRUD ---

  const handleCreateProduct = async () => {
    if (!prodEditor || !prodEditor.name.trim()) {
      setError(t("validation.nameRequired"));
      return;
    }
    const priceKurus = parsePriceLira(prodEditor.priceLira);
    if (priceKurus === null || priceKurus < 0) {
      setError(t("validation.priceRequired"));
      return;
    }
    setLoading((s) => ({ ...s, prod: true }));
    setError(null);
    try {
      await createProdMutate({
        input: {
          name: prodEditor.name.trim(),
          unitPriceKurus: priceKurus,
          vatRatePercent: prodEditor.vatRatePercent as 0 | 1 | 8 | 10 | 20,
          currency: "TRY",
          // A new product sends only the details that were filled in.
          ...newDetails(prodEditor.details),
          ...(prodEditor.categoryId
            ? { categoryId: prodEditor.categoryId }
            : {}),
          ...(prodEditor.stationId ? { stationId: prodEditor.stationId } : {}),
          trackStock: prodEditor.trackStock,
          ...(prodEditor.trackStock
            ? {
                stockQuantity: prodEditor.stockQuantity,
                ...(prodEditor.lowStockThreshold !== null
                  ? {
                      lowStockThreshold:
                        prodEditor.lowStockThreshold as unknown as Record<
                          string,
                          never
                        > | null,
                    }
                  : {}),
              }
            : {}),
        },
      });
      setProdEditor(null);
      setLoading((s) => ({ ...s, prod: false }));
      toast.add({
        title: t("saved"),
        description: t("productCreated"),
        type: "success",
      });
    } catch (err: unknown) {
      setError(isAccessReadOnlyError(err) ? t("writeDenied") : t("saveFailed"));
      setLoading((s) => ({ ...s, prod: false }));
    }
  };

  const handleUpdateProduct = async () => {
    if (!prodEditor || !prodEditor.name.trim()) {
      setError(t("validation.nameRequired"));
      return;
    }
    const priceKurus = parsePriceLira(prodEditor.priceLira);
    if (priceKurus === null || priceKurus < 0) {
      setError(t("validation.priceRequired"));
      return;
    }
    setLoading((s) => ({ ...s, prod: true }));
    setError(null);
    try {
      await updateProdMutate({
        productId: prodEditor.id ?? "",
        input: {
          name: prodEditor.name.trim(),
          unitPriceKurus: priceKurus,
          vatRatePercent: prodEditor.vatRatePercent as 0 | 1 | 8 | 10 | 20,
          categoryId: prodEditor.categoryId as Record<string, never> | null,
          stationId: prodEditor.stationId,
          ...detailsInput(prodEditor.details),
          trackStock: prodEditor.trackStock,
          lowStockThreshold: prodEditor.lowStockThreshold as Record<
            string,
            never
          > | null,
        },
      });
      setProdEditor(null);
      setLoading((s) => ({ ...s, prod: false }));
      toast.add({
        title: t("saved"),
        description: t("productUpdated"),
        type: "success",
      });
    } catch (err: unknown) {
      setError(isAccessReadOnlyError(err) ? t("writeDenied") : t("saveFailed"));
      setLoading((s) => ({ ...s, prod: false }));
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setError(null);
    try {
      await deleteProdMutate({ productId: id });
      setProdEditor(null);
      toast.add({
        title: t("saved"),
        description: t("productDeleted"),
        type: "success",
      });
    } catch (err: unknown) {
      setError(
        isAccessReadOnlyError(err) ? t("writeDenied") : t("deleteFailed"),
      );
    }
  };

  const handleAttachBarcode = async () => {
    if (!prodEditor?.id) return;
    const code = barcodeDraft.trim();
    if (!code) return;
    setBarcodeError(hasValidBarcodeShape(code) ? null : t("barcodeFormatHint"));
    try {
      await attachBarcodeMutate({ productId: prodEditor.id, code });
      setBarcodeDraft("");
      setBarcodeError(null);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409) {
        setBarcodeError(t("barcodeDuplicate"));
      } else if (err instanceof ApiError && err.status === 400) {
        setBarcodeError(t("barcodeInvalid"));
      } else {
        setBarcodeError(t("barcodeSaveFailed"));
      }
    }
  };

  const handleDetachBarcode = async (code: string) => {
    if (!prodEditor?.id) return;
    try {
      await detachBarcodeMutate({ productId: prodEditor.id, code });
    } catch {
      setBarcodeError(t("barcodeSaveFailed"));
    }
  };

  const handleImageChange = (imageUrl: string | null) => {
    // The upload/setDefault/confirm mutations invalidate the products
    // query on success, so the refetched product list (and
    // currentProdImageUrl) reflects the new image. The callback is kept
    // for symmetry with the ProductImageManager contract.
    void imageUrl;
  };

  // --- State & conditional rendering ---

  if (!signedIn) {
    return (
      <main className="mx-auto flex w-full min-h-[70dvh] items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
        <div className="text-center">
          <h2 className="text-2xl font-semibold">{t("signInRequired")}</h2>
        </div>
      </main>
    );
  }

  const loadingScreen =
    catListLoading || prodListLoading || loading.cat || loading.prod;

  if (loadingScreen) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (catListError || prodListError) {
    return (
      <main className="mx-auto flex w-full min-h-[70dvh] items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
        <div className="text-center">
          <h2 className="text-2xl font-semibold">{t("error")}</h2>
        </div>
      </main>
    );
  }

  // --- Render ---

  return (
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      {canWrite && (
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="self-start"
          onClick={() => setImportOpen(true)}
        >
          <FileUp aria-hidden="true" />
          {importT("open")}
        </Button>
      )}
      {importOpen && canWrite && (
        <ProductImportDialog
          businessId={businessId}
          onClose={() => setImportOpen(false)}
        />
      )}
      {(canShareOut || canShareIn) && (
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="self-start"
          onClick={() => setShareOpen(true)}
        >
          <Share2 aria-hidden="true" />
          {shareT("openAction")}
        </Button>
      )}
      <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="mt-2 break-words text-3xl font-semibold sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("body")}
          </p>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <Button
              type="button"
              size="lg"
              onClick={() =>
                setCatEditor({
                  id: null,
                  name: "",
                  stationId: null,
                  isActive: true,
                })
              }
            >
              {t("addCategory")}
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() =>
                setProdEditor({
                  id: null,
                  name: "",
                  priceLira: "",
                  vatRatePercent: 0,
                  details: NO_DETAILS,
                  categoryId: null,
                  stationId: null,
                  trackStock: false,
                  stockQuantity: 0,
                  lowStockThreshold: null,
                  isActive: true,
                })
              }
            >
              {t("addProduct")}
            </Button>
          </div>
        )}
      </header>

      {error && <Banner variant="error" title={error} />}

      {!canWrite && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
        />
      )}

      {/* Categories */}
      <section className="mb-8">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 className="text-xl font-semibold">{t("categories")}</h2>
          {canWrite && (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                setCatEditor({
                  id: null,
                  name: "",
                  stationId: null,
                  isActive: true,
                })
              }
            >
              {t("addCategory")}
            </Button>
          )}
        </div>

        {canWrite && (
          <div className="mb-3">
            <label className="text-sm font-medium">{t("filterActive")}</label>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as CategoryStatus)
              }
              className="mt-1 block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">{t("showAll")}</option>
              <option value="active">{t("active")}</option>
              <option value="inactive">{t("inactive")}</option>
            </select>
          </div>
        )}

        {catRows.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground">
            {canWrite && (
              <Button
                type="button"
                size="lg"
                onClick={() =>
                  setCatEditor({
                    id: null,
                    name: "",
                    stationId: null,
                    isActive: true,
                  })
                }
              >
                {t("addFirstCategory")}
              </Button>
            )}
            <p>{t("noCategories")}</p>
          </div>
        ) : (
          <div className="relative min-w-0 overflow-x-auto">
            <table className="stack-table min-w-full border-collapse">
              <thead>
                <tr className="border-b text-xs text-muted-foreground uppercase">
                  <th className="p-3 text-left">{t("name")}</th>
                  <th className="p-3 text-left">{t("station")}</th>
                  <th className="p-3 text-left">{t("active")}</th>
                  {canWrite && <th className="p-3 text-right" />}
                </tr>
              </thead>
              <tbody>
                {catRows.map((cat) => (
                  <tr
                    key={cat.id}
                    className="border-b transition-colors hover:bg-muted/50"
                  >
                    <td className="p-3 font-medium">{cat.name}</td>
                    <td data-label={t("station")} className="p-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold",
                          cat.stationId || cat.station !== "NONE"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {formatStationName(cat.stationId, cat.station)}
                      </span>
                    </td>
                    <td data-label={t("active")} className="p-3">
                      {cat.isActive ? t("active") : t("inactive")}
                    </td>
                    {canWrite && (
                      <td data-row-actions className="p-3 text-right gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCatEditor({
                              id: cat.id,
                              name: cat.name,
                              stationId: cat.stationId ?? null,
                              isActive: cat.isActive,
                            })
                          }
                          aria-label={t("editCategory", { name: cat.name })}
                          className="inline-grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat.id)}
                          aria-label={t("deleteCategory", { name: cat.name })}
                          className="inline-grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {catEditor && (
          <Dialog
            open={true}
            onOpenChange={() => {
              setCatEditor(null);
            }}
          >
            <DialogContent
              closeLabel={t("close")}
              className="flex max-h-[88dvh] flex-col gap-0 overflow-hidden rounded-t-[2rem] border-primary/15 bg-card/95 p-0 shadow-2xl shadow-primary/10 backdrop-blur-xl md:max-h-[85dvh] md:rounded-[2rem]"
            >
              <DialogHeader className="shrink-0 border-b px-5 py-4 pr-12 sm:px-6">
                <DialogTitle className="text-xl font-semibold sm:text-2xl">
                  {catEditor.id ? t("editTitle") : t("addTitle")}
                </DialogTitle>
              </DialogHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium sm:col-span-2">
                    {t("nameLabel")}
                    <input
                      value={catEditor.name}
                      onChange={(e) =>
                        setCatEditor({
                          ...catEditor,
                          name: e.target.value,
                        })
                      }
                      maxLength={80}
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      autoComplete="off"
                      autoFocus
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("stationLabel")}
                    <select
                      value={catEditor.stationId ?? ""}
                      onChange={(e) => {
                        if (e.target.value === "__new__") {
                          setCatEditor(null);
                          router.push("/printers");
                          return;
                        }
                        setCatEditor({
                          ...catEditor,
                          stationId: e.target.value || null,
                        });
                      }}
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">{t("noStation")}</option>
                      {activeStations.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                      {catEditor.stationId &&
                        stationById.get(catEditor.stationId)?.archivedAt && (
                          <option value={catEditor.stationId}>
                            {formatStationName(catEditor.stationId)}
                          </option>
                        )}
                      <option value="__new__">{t("newStation")}</option>
                    </select>
                  </label>
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("activeLabel")}
                    <select
                      value={catEditor.isActive ? "true" : "false"}
                      onChange={(e) =>
                        setCatEditor({
                          ...catEditor,
                          isActive: e.target.value === "true",
                        })
                      }
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="true">{t("active")}</option>
                      <option value="false">{t("inactive")}</option>
                    </select>
                  </label>
                </div>
              </div>
              <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none border-t bg-transparent px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:px-6 md:pb-4">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={() => setCatEditor(null)}
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={
                    catEditor.id ? handleUpdateCategory : handleCreateCategory
                  }
                  disabled={createCatPending || updateCatPending}
                >
                  {createCatPending || updateCatPending
                    ? t("saving")
                    : t("save")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </section>

      {/* Products */}
      <section className="mb-8">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-xl font-semibold">{t("products")}</h2>
          {canWrite && (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                setProdEditor({
                  id: null,
                  name: "",
                  priceLira: "",
                  vatRatePercent: 0,
                  details: NO_DETAILS,
                  categoryId: null,
                  stationId: null,
                  trackStock: false,
                  stockQuantity: 0,
                  lowStockThreshold: null,
                  isActive: true,
                })
              }
            >
              {t("addProduct")}
            </Button>
          )}
        </div>

        {canWrite && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 mb-3">
            <div>
              <label className="text-sm font-medium">{t("filterActive")}</label>
              <select
                value={productFilterActive}
                onChange={(e) =>
                  setProductFilterActive(e.target.value as CategoryStatus)
                }
                className="mt-1 block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">{t("showAll")}</option>
                <option value="active">{t("active")}</option>
                <option value="inactive">{t("inactive")}</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">
                {t("filterCategory")}
              </label>
              <select
                value={
                  productFilterCategory === null ? "" : productFilterCategory
                }
                onChange={(e) =>
                  setProductFilterCategory(e.target.value || null)
                }
                className="mt-1 block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">{t("allCategories")}</option>
                {catRows.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {prodRows.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground">
            {canWrite && (
              <Button
                type="button"
                size="lg"
                onClick={() =>
                  setProdEditor({
                    id: null,
                    name: "",
                    priceLira: "",
                    vatRatePercent: 0,
                    details: NO_DETAILS,
                    categoryId: null,
                    stationId: null,
                    trackStock: false,
                    stockQuantity: 0,
                    lowStockThreshold: null,
                    isActive: true,
                  })
                }
              >
                {t("addFirstProduct")}
              </Button>
            )}
            <p>{t("noProducts")}</p>
          </div>
        ) : (
          <div className="relative min-w-0 overflow-x-auto">
            <table className="stack-table min-w-full border-collapse">
              <thead>
                <tr className="border-b text-xs text-muted-foreground uppercase">
                  <th className="p-2 lg:p-3 text-left">{t("name")}</th>
                  <th className="p-2 lg:p-3 text-left">{t("price")}</th>
                  <th className="p-2 lg:p-3 text-left">{t("category")}</th>
                  <th className="p-2 lg:p-3 text-left">{t("barcodes")}</th>
                  <th className="p-2 lg:p-3 text-left">{t("stock")}</th>
                  <th className="p-2 lg:p-3 text-left">{t("active")}</th>
                  {canWrite && <th className="p-2 lg:p-3 text-right" />}
                </tr>
              </thead>
              <tbody>
                {prodRows.map((prod) => {
                  const catId = getCategoryId(prod);
                  const catName = catId
                    ? (catRows.find((c) => c.id === catId)?.name ??
                      t("uncategorized"))
                    : t("uncategorized");
                  return (
                    <tr
                      key={prod.id}
                      className="border-b transition-colors hover:bg-muted/50"
                    >
                      <td className="p-2 lg:p-3 font-medium">
                        <div className="flex min-w-0 items-center gap-3">
                          <ProductImage
                            src={
                              typeof prod.imageUrl === "string"
                                ? prod.imageUrl
                                : null
                            }
                            alt={prod.name}
                            sizes="56px"
                            className="w-14 shrink-0"
                          />
                          <span className="min-w-0 break-words">
                            {prod.name}
                          </span>
                        </div>
                      </td>
                      <td
                        data-label={t("price")}
                        className="p-2 lg:p-3 font-mono"
                      >
                        {formatMoney(
                          prod.unitPriceKurus,
                          prod.currency ?? "TRY",
                          locale,
                        )}
                      </td>
                      <td data-label={t("category")} className="p-2 lg:p-3">
                        {catName}
                      </td>
                      <td data-label={t("barcodes")} className="p-2 lg:p-3">
                        <div className="flex max-w-56 flex-wrap justify-end gap-1 md:justify-start">
                          {(prod.barcodes ?? []).length > 0 ? (
                            prod.barcodes.map((code) => (
                              <span
                                key={code}
                                className="rounded-lg bg-muted px-2 py-1 font-mono text-xs"
                              >
                                {code}
                              </span>
                            ))
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </div>
                      </td>
                      <td data-label={t("stock")} className="p-2 lg:p-3">
                        {prod.trackStock ? (
                          <span
                            className={cn(
                              "inline-flex rounded-lg px-2 py-1 text-xs font-semibold",
                              typeof prod.lowStockThreshold === "number" &&
                                prod.stockQuantity <= prod.lowStockThreshold
                                ? "bg-amber-500/15 text-amber-700"
                                : "bg-emerald-500/15 text-emerald-700",
                            )}
                          >
                            {prod.stockQuantity}
                            {typeof prod.lowStockThreshold === "number" &&
                              prod.stockQuantity <= prod.lowStockThreshold &&
                              ` · ${t("lowStock")}`}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            {t("notTracked")}
                          </span>
                        )}
                      </td>
                      <td data-label={t("active")} className="p-2 lg:p-3">
                        {prod.isActive ? t("active") : t("inactive")}
                      </td>
                      {canWrite && (
                        <td
                          data-row-actions
                          className="p-2 lg:p-3 text-right gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setProdEditor({
                                id: prod.id,
                                name: prod.name,
                                priceLira: (prod.unitPriceKurus / 100).toFixed(
                                  2,
                                ),
                                vatRatePercent: prod.vatRatePercent ?? 10,
                                details: detailsOf(prod),
                                categoryId: catId,
                                stationId: prod.stationId ?? null,
                                trackStock: prod.trackStock ?? false,
                                stockQuantity: prod.stockQuantity ?? 0,
                                lowStockThreshold:
                                  typeof prod.lowStockThreshold === "number"
                                    ? prod.lowStockThreshold
                                    : null,
                                isActive: prod.isActive ?? true,
                              });
                              setBarcodeDraft("");
                              setBarcodeError(null);
                            }}
                            aria-label={t("editProduct", { name: prod.name })}
                            className="inline-grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id)}
                            aria-label={t("deleteProduct", { name: prod.name })}
                            className="inline-grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {prodEditor && (
          <Dialog
            open={true}
            onOpenChange={() => {
              setProdEditor(null);
            }}
          >
            <DialogContent
              closeLabel={t("close")}
              className="flex max-h-[88dvh] flex-col gap-0 overflow-hidden rounded-t-[2rem] border-primary/15 bg-card/95 p-0 shadow-2xl shadow-primary/10 backdrop-blur-xl md:max-h-[85dvh] md:rounded-[2rem]"
            >
              <DialogHeader className="shrink-0 border-b px-5 py-4 pr-12 sm:px-6">
                <DialogTitle className="text-xl font-semibold sm:text-2xl">
                  {prodEditor.id ? t("editTitle") : t("addTitle")}
                </DialogTitle>
              </DialogHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("nameLabel")}
                    <input
                      value={prodEditor.name}
                      onChange={(e) =>
                        setProdEditor({
                          ...prodEditor,
                          name: e.target.value,
                        })
                      }
                      maxLength={120}
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      autoComplete="off"
                      autoFocus
                    />
                  </label>
                  <MoneyInput
                    label={t("priceLabel")}
                    placeholder="0.00"
                    value={prodEditor.priceLira}
                    onChange={(value) =>
                      setProdEditor({ ...prodEditor, priceLira: value })
                    }
                  />
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("vatRateLabel")}
                    <select
                      value={String(prodEditor.vatRatePercent)}
                      onChange={(e) =>
                        setProdEditor({
                          ...prodEditor,
                          vatRatePercent: parseInt(e.target.value, 10),
                        })
                      }
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {[0, 1, 8, 10, 20].map((rate) => (
                        <option key={rate} value={rate}>
                          {rate}%
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="-mt-2 text-sm text-muted-foreground sm:col-span-2">
                    {t("vatIncludedHint")}
                  </p>
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("categoryLabel")}
                    <select
                      value={prodEditor.categoryId ?? ""}
                      onChange={(e) =>
                        setProdEditor({
                          ...prodEditor,
                          categoryId: e.target.value || null,
                        })
                      }
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">{t("uncategorized")}</option>
                      {catRows.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("stationLabel")}
                    <select
                      value={prodEditor.stationId ?? ""}
                      onChange={(e) => {
                        if (e.target.value === "__new__") {
                          setProdEditor(null);
                          router.push("/printers");
                          return;
                        }
                        setProdEditor({
                          ...prodEditor,
                          stationId: e.target.value || null,
                        });
                      }}
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">{t("useCategoryStation")}</option>
                      {activeStations.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                      {prodEditor.stationId &&
                        stationById.get(prodEditor.stationId)?.archivedAt && (
                          <option value={prodEditor.stationId}>
                            {formatStationName(prodEditor.stationId)}
                          </option>
                        )}
                      <option value="__new__">{t("newStation")}</option>
                    </select>
                  </label>
                  <ProductDetailsFields
                    value={prodEditor.details}
                    onChange={(details) =>
                      setProdEditor({ ...prodEditor, details })
                    }
                  />
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("trackStockLabel")}
                    <select
                      value={prodEditor.trackStock ? "true" : "false"}
                      onChange={(e) =>
                        setProdEditor({
                          ...prodEditor,
                          trackStock: e.target.value === "true",
                        })
                      }
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="false">{t("disabled")}</option>
                      <option value="true">{t("enabled")}</option>
                    </select>
                  </label>
                  <p className="-mt-2 text-sm text-muted-foreground sm:col-span-2">
                    {t("trackStockHint")}
                  </p>
                  {prodEditor.trackStock && (
                    <>
                      <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                        {t("stockQuantityLabel")}
                        <input
                          type="number"
                          value={prodEditor.stockQuantity || ""}
                          onChange={(e) =>
                            setProdEditor({
                              ...prodEditor,
                              stockQuantity: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          min={0}
                          className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </label>
                      <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                        {t("lowStockThresholdLabel")}
                        <input
                          type="number"
                          value={prodEditor.lowStockThreshold ?? ""}
                          onChange={(e) =>
                            setProdEditor({
                              ...prodEditor,
                              lowStockThreshold:
                                e.target.value === ""
                                  ? null
                                  : parseInt(e.target.value, 10),
                            })
                          }
                          min={0}
                          className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </label>
                    </>
                  )}
                  {prodEditor.id && (
                    <div className="min-w-0 space-y-3 rounded-2xl border bg-muted/20 p-4 sm:col-span-2">
                      <div>
                        <h3 className="font-semibold">{t("barcodes")}</h3>
                        <p className="text-sm text-muted-foreground">
                          {t("barcodeHint")}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(currentProd?.barcodes ?? []).map((code) => (
                          <span
                            key={code}
                            className="inline-flex items-center gap-2 rounded-xl border bg-background px-3 py-2 font-mono text-sm"
                          >
                            {code}
                            <button
                              type="button"
                              className="min-h-8 min-w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => void handleDetachBarcode(code)}
                              disabled={detachBarcodePending}
                              aria-label={t("removeBarcode", { code })}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative min-w-0 flex-1">
                          <input
                            value={barcodeDraft}
                            onChange={(e) => setBarcodeDraft(e.target.value)}
                            placeholder={t("barcodePlaceholder")}
                            aria-label={t("barcodePlaceholder")}
                            className="min-h-12 w-full min-w-0 rounded-2xl border bg-background pr-14 pl-4 font-mono text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            maxLength={64}
                          />
                          <button
                            type="button"
                            aria-label={t("scanBarcode")}
                            disabled={attachBarcodePending}
                            onClick={() => setScannerOpen(true)}
                            className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-primary transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 [@media(hover:hover)]:hover:bg-muted"
                          >
                            <ScanBarcode
                              aria-hidden="true"
                              className="size-6"
                            />
                          </button>
                        </div>
                        <Button
                          type="button"
                          size="lg"
                          onClick={() => void handleAttachBarcode()}
                          disabled={
                            !barcodeDraft.trim() || attachBarcodePending
                          }
                        >
                          {attachBarcodePending ? t("saving") : t("addBarcode")}
                        </Button>
                      </div>
                      {barcodeError && (
                        <p className="text-sm text-destructive">
                          {barcodeError}
                        </p>
                      )}
                      {/* Inside the editor so Base UI treats it as a nested
                          dialog. A scan only fills the field: the user checks
                          the code before it is linked to the product. */}
                      <CameraBarcodeScanner
                        open={scannerOpen}
                        onClose={() => setScannerOpen(false)}
                        onDetected={(code) => {
                          setBarcodeDraft(code);
                          setBarcodeError(null);
                        }}
                      />
                    </div>
                  )}
                  <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
                    {t("activeLabel")}
                    <select
                      value={prodEditor.isActive ? "true" : "false"}
                      onChange={(e) =>
                        setProdEditor({
                          ...prodEditor,
                          isActive: e.target.value === "true",
                        })
                      }
                      className="min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="true">{t("active")}</option>
                      <option value="false">{t("inactive")}</option>
                    </select>
                  </label>
                  {canWrite && prodEditor.id && (
                    <div className="min-w-0 sm:col-span-2">
                      <ProductImageManager
                        productId={prodEditor.id}
                        businessId={businessId ?? null}
                        currentImageUrl={currentProdImageUrl}
                        productName={prodEditor.name}
                        canWrite={canWrite}
                        onImageChange={handleImageChange}
                      />
                    </div>
                  )}
                  {canWrite && !prodEditor.id && (
                    <div className="min-w-0 sm:col-span-2">
                      <p className="text-sm text-muted-foreground">
                        {t("imageSaveFirst")}
                      </p>
                    </div>
                  )}
                </div>
              </div>
              <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none border-t bg-transparent px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:px-6 md:pb-4">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={() => setProdEditor(null)}
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={
                    prodEditor.id ? handleUpdateProduct : handleCreateProduct
                  }
                  disabled={createProdPending || updateProdPending}
                >
                  {createProdPending || updateProdPending
                    ? t("saving")
                    : t("save")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </section>
      {shareOpen && (
        <ShareCodeDialog
          title={shareT("menuTitle")}
          businessId={businessId}
          canExport={canShareOut}
          canImport={canShareIn}
          targets={(["categories", "products"] as const).map((kind) => ({
            kind,
            label: shareT(`kinds.${kind}`),
            summary: shareT(`scope.${kind}`),
            existing: (
              (kind === "categories" ? catListData : prodListData)?.data ?? []
            ).map((item) => item.name),
            invalidateKeys: [menuKeys.all(businessId)],
          }))}
          onClose={() => setShareOpen(false)}
        />
      )}
    </main>
  );
}
