/*
 * Product picker of the order screen: search (and barcode) field, category
 * strip and touch tiles. It only reports what was picked; the order screen
 * owns the draft.
 *
 * One field serves typing and hardware scanners, because a scanner is a
 * keyboard that types the code and presses Enter. The field is not focused
 * automatically: that would open the on-screen keyboard over the products.
 */
"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { ScanBarcode, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ProductImage } from "@/components/product-image";
import { CameraBarcodeScanner } from "@/features/bills/components/camera-barcode-scanner";
import { formatMoney } from "@/lib/money";
import type { Category, Product } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/** Filter value for products without an active category. */
const OTHER = "other";

function productCategory(
  product: Product,
  knownCategoryIds: ReadonlySet<string>,
): string {
  const categoryId = product.categoryId as unknown;
  return typeof categoryId === "string" && knownCategoryIds.has(categoryId)
    ? categoryId
    : OTHER;
}

export function OrderCatalog({
  products,
  categories,
  quantityByProduct,
  barcodeEnabled,
  disabled,
  onPick,
  onBarcode,
}: {
  products: Product[];
  categories: Category[];
  quantityByProduct: ReadonlyMap<string, number>;
  barcodeEnabled: boolean;
  disabled: boolean;
  onPick: (product: Product) => void;
  /** Resolves true when the code matched, so the field can be cleared. */
  onBarcode: (code: string) => Promise<boolean>;
}) {
  const t = useTranslations("OrderEntryPage");
  const locale = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const { chips, categoryByProduct } = useMemo(() => {
    const known = new Set(categories.map((item) => item.id));
    const byProduct = new Map(
      products.map((product) => [product.id, productCategory(product, known)]),
    );
    const used = new Set(byProduct.values());
    const visible = categories
      .filter((item) => used.has(item.id))
      .map((item) => ({ id: item.id, name: item.name }));
    return {
      categoryByProduct: byProduct,
      chips:
        visible.length > 0 && used.has(OTHER)
          ? [...visible, { id: OTHER, name: t("otherCategory") }]
          : visible,
    };
  }, [categories, products, t]);

  // A category can disappear while selected (edited on another device).
  const activeCategory = chips.some((chip) => chip.id === category)
    ? category
    : null;
  const query = search.trim().toLocaleLowerCase(locale);
  // Searching looks through the whole menu, whatever category is open.
  const visibleProducts = products.filter((product) =>
    query
      ? product.name.toLocaleLowerCase(locale).includes(query)
      : activeCategory === null ||
        categoryByProduct.get(product.id) === activeCategory,
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const code = search.trim();
    // Enter after a name search only closes the on-screen keyboard.
    if (!barcodeEnabled || disabled || !code || visibleProducts.length > 0) {
      inputRef.current?.blur();
      return;
    }
    if (await onBarcode(code)) setSearch("");
  };

  const chipClassName = (active: boolean) =>
    cn(
      "min-h-11 shrink-0 rounded-2xl border px-4 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:w-full lg:shrink lg:py-2 lg:text-left lg:break-words",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "bg-card active:bg-muted [@media(hover:hover)]:hover:bg-muted",
    );

  return (
    <section
      aria-label={t("products")}
      className="flex min-h-0 min-w-0 flex-1 flex-col md:gap-3"
    >
      {/* Sticky only when the screen is tall enough: on a phone held sideways
          it would cover most of the products. */}
      <div className="z-20 -mx-3 flex min-w-0 flex-col gap-2 bg-background/95 px-3 py-2 backdrop-blur [@media(min-height:30rem)]:sticky [@media(min-height:30rem)]:top-0 md:static md:mx-0 md:bg-transparent md:p-0 md:backdrop-blur-none md:[@media(max-height:30rem)]:flex-row">
        <form
          role="search"
          onSubmit={(event) => void handleSubmit(event)}
          className="min-w-0 md:[@media(max-height:30rem)]:flex-1"
        >
          <div className="relative min-w-0">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              ref={inputRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t("search")}
              placeholder={
                barcodeEnabled
                  ? t("searchBarcodePlaceholder")
                  : t("searchPlaceholder")
              }
              autoComplete="off"
              enterKeyHint="search"
              className={cn(
                "min-h-12 w-full min-w-0 rounded-2xl border bg-card pl-10 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring",
                // Room for the buttons inside the field.
                search && barcodeEnabled
                  ? "pr-24"
                  : search || barcodeEnabled
                    ? "pr-12"
                    : "pr-3",
              )}
            />
            {search && (
              <button
                type="button"
                aria-label={t("clearSearch")}
                onClick={() => {
                  setSearch("");
                  inputRef.current?.focus();
                }}
                className={cn(
                  "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring",
                  barcodeEnabled ? "right-12" : "right-0.5",
                )}
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            )}
            {barcodeEnabled && (
              <button
                type="button"
                aria-label={t("scanBarcode")}
                disabled={disabled}
                onClick={() => setScannerOpen(true)}
                className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-primary transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 [@media(hover:hover)]:hover:bg-muted"
              >
                <ScanBarcode aria-hidden="true" className="size-6" />
              </button>
            )}
          </div>
        </form>
        {chips.length > 0 && (
          <div
            role="group"
            aria-label={t("categories")}
            className="-mx-3 flex [scrollbar-width:none] gap-2 overflow-x-auto px-3 md:mx-0 md:px-0 md:[@media(max-height:30rem)]:flex-1 lg:hidden"
          >
            <CategoryChips
              chips={chips}
              active={query ? undefined : activeCategory}
              allLabel={t("allCategories")}
              className={chipClassName}
              onSelect={(id) => {
                setCategory(id);
                setSearch("");
              }}
            />
          </div>
        )}
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 gap-3">
        {chips.length > 0 && (
          <div
            role="group"
            aria-label={t("categories")}
            className="pos-os-scrollbar hidden w-40 shrink-0 content-start gap-2 overflow-y-auto lg:grid xl:w-48"
          >
            <CategoryChips
              chips={chips}
              active={query ? undefined : activeCategory}
              allLabel={t("allCategories")}
              className={chipClassName}
              onSelect={(id) => {
                setCategory(id);
                setSearch("");
              }}
            />
          </div>
        )}
        {visibleProducts.length === 0 ? (
          <p className="grid min-h-40 flex-1 place-items-center rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
            {products.length === 0 ? t("noProducts") : t("noMatches")}
          </p>
        ) : (
          <ul className="pos-os-scrollbar grid min-w-0 flex-1 auto-rows-min grid-cols-2 content-start gap-2 pt-2 pb-3 sm:grid-cols-3 md:grid-cols-2 md:pt-0 md:overflow-y-auto md:overscroll-contain lg:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]">
            {visibleProducts.map((product) => {
              const price = formatMoney(
                product.unitPriceKurus,
                product.currency,
                locale,
              );
              const count = quantityByProduct.get(product.id) ?? 0;
              const imageUrl = product.imageUrl as unknown;
              return (
                <li key={product.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={t("addProduct", { name: product.name, price })}
                    onClick={() => onPick(product)}
                    className={cn(
                      "relative flex h-full min-h-24 w-full min-w-0 touch-manipulation flex-col justify-between gap-2 rounded-2xl border bg-card p-3 text-left transition active:scale-[0.98] active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:active:scale-100 [@media(hover:hover)]:hover:border-primary/60",
                      count > 0 && "border-primary bg-primary/10",
                    )}
                  >
                    {typeof imageUrl === "string" && (
                      <ProductImage src={imageUrl} alt="" sizes="200px" />
                    )}
                    <span
                      className={cn(
                        "line-clamp-3 text-base leading-snug font-semibold break-words",
                        count > 0 && typeof imageUrl !== "string" && "pr-8",
                      )}
                    >
                      {product.name}
                    </span>
                    <span className="text-base text-muted-foreground tabular-nums">
                      {price}
                    </span>
                    {count > 0 && (
                      <span className="absolute top-2 right-2 grid h-7 min-w-7 place-items-center rounded-full bg-primary px-1.5 text-sm font-bold text-primary-foreground tabular-nums">
                        <span aria-hidden="true">{count}</span>
                        <span className="sr-only">
                          {t("inOrder", { count })}
                        </span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {scannerOpen && (
        <CameraBarcodeScanner
          open
          onClose={() => setScannerOpen(false)}
          onDetected={(code) => void onBarcode(code)}
        />
      )}
    </section>
  );
}

function CategoryChips({
  chips,
  active,
  allLabel,
  className,
  onSelect,
}: {
  chips: Array<{ id: string; name: string }>;
  /** `null` means "all"; `undefined` means no chip applies (searching). */
  active: string | null | undefined;
  allLabel: string;
  className: (active: boolean) => string;
  onSelect: (id: string | null) => void;
}) {
  return [{ id: null, name: allLabel }, ...chips].map((chip) => (
    <button
      key={chip.id ?? "all"}
      type="button"
      aria-pressed={active === chip.id}
      onClick={() => onSelect(chip.id)}
      className={className(active === chip.id)}
    >
      {chip.name}
    </button>
  ));
}
