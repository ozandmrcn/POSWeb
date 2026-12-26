/*
 * QR menu management workspace (Web PLAN 13.11).
 *
 * The backend owns menu identity, public URLs, product validity and image
 * generation. This component stages only the editor state locally and renders
 * the returned menu data, including the inline image fallback.
 */
"use client";

import { mayUser } from "@/features/permissions/may-user";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Copy,
  Download,
  ExternalLink,
  Pencil,
  Plus,
  Palette,
  Printer,
  QrCode,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { PublicProfileSection } from "@/features/qr-menus/components/public-profile-section";
import { useMe } from "@/features/auth/hooks/use-me";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { useCreateQrMenu } from "@/features/qr-menus/hooks/use-create-qr-menu";
import { useDeleteQrMenu } from "@/features/qr-menus/hooks/use-delete-qr-menu";
import { useListQrMenus } from "@/features/qr-menus/hooks/use-list-qr-menus";
import { useUpdateQrMenu } from "@/features/qr-menus/hooks/use-update-qr-menu";
import type { QrMenu } from "@/lib/api/types";
import { ApiError } from "@/lib/api/client";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { useSessionState } from "@/lib/session/use-session-state";

function isFeatureDisabled(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 503 || error.code === "FEATURE_DISABLED")
  );
}

function menuImage(menu: QrMenu): string | null {
  const url = menu.qrImageUrl as unknown;
  if (typeof url === "string" && url.trim().length > 0) return url;
  const dataUrl = menu.qrImageDataUrl as unknown;
  return typeof dataUrl === "string" && dataUrl.trim().length > 0
    ? dataUrl
    : null;
}

const FALLBACK_QR_SIZE = 480;

function GeneratedQrCode({
  menuUrl,
  menuPath,
  alt,
  fallbackText,
}: {
  menuUrl: string | null;
  menuPath: string;
  alt: string;
  fallbackText: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const target =
      menuUrl && menuUrl.trim().length > 0
        ? menuUrl
        : `${window.location.origin}${menuPath}`;
    import("@zxing/browser")
      .then(({ BrowserQRCodeSvgWriter }) => {
        if (!active) return;
        const svg = new BrowserQRCodeSvgWriter().write(
          target,
          FALLBACK_QR_SIZE,
          FALLBACK_QR_SIZE,
        );
        svg.setAttribute("width", "100%");
        svg.setAttribute("height", "100%");
        svg.setAttribute(
          "viewBox",
          `0 0 ${FALLBACK_QR_SIZE} ${FALLBACK_QR_SIZE}`,
        );
        svg.setAttribute("aria-hidden", "true");
        boxRef.current?.replaceChildren(svg);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [menuPath, menuUrl]);

  if (failed) {
    return (
      <p className="mt-4 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
        {fallbackText}
      </p>
    );
  }

  return (
    <div
      ref={boxRef}
      role="img"
      aria-label={alt}
      className="qr-menu-print-image mx-auto mt-4 aspect-square size-48 rounded-2xl border bg-white p-1"
    />
  );
}

async function waitForPrintImages(card: HTMLElement) {
  const images = Array.from(card.querySelectorAll("img"));
  await Promise.all(
    images.map((image) =>
      image.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            image.addEventListener("load", () => resolve(), { once: true });
            image.addEventListener("error", () => resolve(), { once: true });
          }),
    ),
  );
}

export function QrMenusPageContent() {
  const t = useTranslations("QrMenusPage");
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const menus = useListQrMenus({
    businessId,
    enabled: sessionState.status === "signed-in" && Boolean(businessId),
  });
  // Product names come from the catalog, so reading it is what counts.
  const canManageMenus = mayUser(me.data, "CATALOG_READ");
  const products = useListProducts({
    businessId,
    enabled:
      sessionState.status === "signed-in" &&
      Boolean(businessId) &&
      canManageMenus,
    isActive: true,
    limit: 200,
  });
  const createMenu = useCreateQrMenu({ businessId });
  const updateMenu = useUpdateQrMenu({ businessId });
  const deleteMenu = useDeleteQrMenu({ businessId });
  const [editing, setEditing] = useState<QrMenu | null>(null);
  const [name, setName] = useState("");
  const [productIds, setProductIds] = useState<string[]>([]);
  const [showEditor, setShowEditor] = useState(false);
  const [validationError, setValidationError] = useState(false);
  const [copyState, setCopyState] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [printingMenuId, setPrintingMenuId] = useState<string | null>(null);

  /*
   * The "Show to customer" link is the in-app QR preview link: opening it
   * navigates to `${window.location.origin}${menu.menuPath}`, so it always
   * resolves to the current origin (localhost in local dev, the app origin in
   * production) and never leaks a stale origin such as a Tailscale URL. The
   * window read happens in the click handler, not during render, so the
   * component stays SSR-safe and the relative `href` still resolves against
   * the current origin.
   *
   * Printed, copied and downloaded links keep using `menu.menuUrl` (falling
   * back to the relative `menuPath`), which the backend pins to
   * `PUBLIC_WEB_URL` (falling back to `CORS_ORIGINS[0]`) whenever no origin
   * hint is sent; see `use-get-qr-menu-qr` for the `x-qr-menu-origin` hint
   * contract. `POST /v1/qr-menus` deliberately omits the hint so the printed
   * QR link stays pinned to `PUBLIC_WEB_URL`.
   */
  const showMenuToCustomer = (menuPath: string) => {
    window.open(`${window.location.origin}${menuPath}`, "_blank");
  };

  const readOnly =
    me.data?.businessStatus === "CANCELLED" ||
    me.data?.businessStatus === "EXPIRED";
  const canWrite = mayUser(me.data, "QR_MENUS_WRITE") && !readOnly;
  const items = menus.data?.data ?? [];
  const availableProducts = products.data?.data ?? [];

  useEffect(() => {
    if (!copyState) return;
    const timeout = window.setTimeout(() => setCopyState(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [copyState]);

  useEffect(() => {
    const handleAfterPrint = () => setPrintingMenuId(null);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  if (me.isLoading || menus.isLoading || products.isLoading)
    return <PosOsLoader label={t("loading")} />;
  if (isFeatureDisabled(menus.error) || isFeatureDisabled(products.error))
    return (
      <Banner
        variant="info"
        title={t("featureDisabledTitle")}
        description={t("featureDisabledBody")}
      />
    );
  if (me.isError || menus.isError || products.isError)
    return (
      <Banner
        variant="error"
        title={t("errorTitle")}
        description={t("errorBody")}
      />
    );

  const openCreate = () => {
    setEditing(null);
    setName("");
    setProductIds([]);
    setValidationError(false);
    setActionError(null);
    setShowEditor(true);
  };

  const openEdit = (menu: QrMenu) => {
    setEditing(menu);
    setName(menu.name);
    setProductIds([...menu.productIds]);
    setValidationError(false);
    setActionError(null);
    setShowEditor(true);
  };

  const submitEditor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    setActionError(null);
    try {
      if (editing)
        await updateMenu.mutateAsync({
          qrMenuId: editing.id,
          input: { name: name.trim(), productIds },
        });
      else await createMenu.mutateAsync({ name: name.trim(), productIds });
      setShowEditor(false);
    } catch (error) {
      setActionError(
        isFeatureDisabled(error) ? t("storageDisabled") : t("saveError"),
      );
    }
  };

  const removeMenu = async (menu: QrMenu) => {
    if (!window.confirm(t("deleteConfirm", { name: menu.name }))) return;
    setActionError(null);
    try {
      await deleteMenu.mutateAsync({ qrMenuId: menu.id });
    } catch (error) {
      setActionError(
        isFeatureDisabled(error) ? t("storageDisabled") : t("deleteError"),
      );
    }
  };

  const regenerateMenu = async (menu: QrMenu) => {
    if (!window.confirm(t("regenerateConfirm", { name: menu.name }))) return;
    setActionError(null);
    try {
      await createMenu.mutateAsync({
        name: menu.name,
        productIds: [...menu.productIds],
      });
      await deleteMenu.mutateAsync({ qrMenuId: menu.id });
    } catch (error) {
      setActionError(
        isFeatureDisabled(error) ? t("storageDisabled") : t("regenerateError"),
      );
    }
  };

  const copyLink = async (menu: QrMenu) => {
    const link =
      typeof menu.menuUrl === "string" ? menu.menuUrl : menu.menuPath;
    try {
      await copyTextToClipboard(link);
      setCopyState(menu.id);
    } catch {
      setActionError(t("copyError"));
    }
  };

  const printMenu = (menuId: string) => {
    setPrintingMenuId(menuId);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(async () => {
        const card = document.querySelector<HTMLElement>(
          `[data-qr-menu-card="${menuId}"]`,
        );
        if (card) await waitForPrintImages(card);
        window.print();
      });
    });
  };

  return (
    <main
      data-qr-menus-workspace="true"
      className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-5 px-4 py-5 pb-8 sm:gap-6 sm:px-6 sm:py-8"
    >
      <header className="rounded-3xl border bg-card/80 p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("title")}
            </h1>
            <p className="mt-3 max-w-prose text-base leading-7 text-muted-foreground">
              {t("body")}
            </p>
          </div>
          {canWrite && (
            <Button size="lg" onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("createAction")}
            </Button>
          )}
        </div>
      </header>
      {readOnly && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
        />
      )}
      {actionError && <Banner variant="error" title={actionError} />}
      {me.data?.userRole === "OWNER" && !readOnly && (
        <PublicProfileSection businessId={businessId} />
      )}
      {copyState && <Banner variant="success" title={t("copied")} />}

      {showEditor && canWrite && (
        <form
          onSubmit={(event) => void submitEditor(event)}
          className="rounded-3xl border bg-card p-5 shadow-sm sm:p-7"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
                {editing ? t("editEyebrow") : t("createEyebrow")}
              </p>
              <h2 className="mt-2 text-2xl font-semibold">
                {editing ? t("editTitle") : t("createTitle")}
              </h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowEditor(false)}
            >
              {t("cancel")}
            </Button>
          </div>
          <label className="mt-5 block">
            <span className="text-sm font-medium">{t("nameLabel")}</span>
            <input
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
            />
          </label>
          <fieldset className="mt-5">
            <legend className="text-sm font-medium">
              {t("productsLabel")}
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {availableProducts.map((product) => {
                const checked = productIds.includes(product.id);
                return (
                  <label
                    key={product.id}
                    className="flex min-h-12 items-center gap-3 rounded-2xl border bg-background px-3"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setProductIds((current) =>
                          checked
                            ? current.filter((id) => id !== product.id)
                            : [...current, product.id],
                        )
                      }
                      className="size-5"
                    />
                    <span className="min-w-0 truncate">{product.name}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {validationError && (
            <p className="mt-3 text-sm text-destructive">
              {t("validationError")}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="mt-5"
            disabled={createMenu.isPending || updateMenu.isPending}
          >
            {createMenu.isPending || updateMenu.isPending
              ? t("saving")
              : t("save")}
          </Button>
        </form>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={QrCode}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <section
          aria-label={t("listLabel")}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((menu) => {
            const image = menuImage(menu);
            return (
              <article
                key={menu.id}
                data-qr-menu-card={menu.id}
                className={`qr-menu-print-card rounded-3xl border bg-card p-5 shadow-sm${printingMenuId === menu.id ? " qr-menu-print-card-active" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-semibold">
                      {menu.name}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {menu.isActive ? t("active") : t("inactive")}
                    </p>
                  </div>
                  <QrCode
                    aria-hidden="true"
                    className="size-6 shrink-0 text-primary"
                  />
                </div>
                {image ? (
                  <Image
                    src={image}
                    alt={t("qrAlt", { name: menu.name })}
                    width={192}
                    height={192}
                    unoptimized
                    className="qr-menu-print-image mx-auto mt-4 aspect-square size-48 rounded-2xl border bg-white object-contain p-1"
                  />
                ) : (
                  <GeneratedQrCode
                    menuUrl={
                      typeof menu.menuUrl === "string" ? menu.menuUrl : null
                    }
                    menuPath={menu.menuPath}
                    alt={t("qrAlt", { name: menu.name })}
                    fallbackText={t("noImage")}
                  />
                )}
                <a
                  href={
                    typeof menu.menuUrl === "string"
                      ? menu.menuUrl
                      : menu.menuPath
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 block truncate py-2.5 text-base font-medium text-primary underline-offset-4 hover:underline"
                >
                  {menu.menuPath}
                </a>
                {(canWrite || menu.productIds.length > 0) && (
                  <p className="text-sm text-muted-foreground">
                    {t("productCount", { count: menu.productIds.length })}
                  </p>
                )}
                {canWrite && menu.listed !== undefined && (
                  <label className="mt-2 flex min-h-11 items-center gap-3 text-sm print:hidden">
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={menu.listed}
                      disabled={updateMenu.isPending}
                      onChange={(event) =>
                        void updateMenu
                          .mutateAsync({
                            qrMenuId: menu.id,
                            input: { listed: event.target.checked },
                          })
                          .catch(() => setActionError(t("listedError")))
                      }
                    />
                    {t("listed")}
                  </label>
                )}
                {/* Two columns on a 320 px phone are narrower than the longest
                    Turkish label, so the labels may wrap to a second line. */}
                <div className="qr-menu-print-controls mt-4 grid grid-cols-2 gap-2 *:h-auto *:min-h-11 *:min-w-0 *:py-1.5 *:whitespace-normal print:hidden">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void copyLink(menu)}
                  >
                    <Copy aria-hidden="true" />
                    {copyState === menu.id ? t("copiedShort") : t("copyLink")}
                  </Button>
                  <a
                    href={menu.menuPath}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(event) => {
                      event.preventDefault();
                      showMenuToCustomer(menu.menuPath);
                    }}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-3 text-center text-sm font-medium"
                  >
                    <ExternalLink
                      aria-hidden="true"
                      className="size-4 shrink-0"
                    />
                    {t("showToCustomer")}
                  </a>
                  {image && (
                    <a
                      href={image}
                      download={`${menu.name}.png`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-medium"
                    >
                      <Download
                        aria-hidden="true"
                        className="size-4 shrink-0"
                      />
                      {t("download")}
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => printMenu(menu.id)}
                  >
                    <Printer aria-hidden="true" />
                    {t("print")}
                  </Button>
                  {mayUser(me.data, "QR_MENUS_DESIGN") && !readOnly && (
                    <Link
                      href={`/qr-menus/${menu.id}/design`}
                      className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-3 text-center text-sm font-medium"
                    >
                      <Palette aria-hidden="true" className="size-4 shrink-0" />
                      {t("design")}
                    </Link>
                  )}
                  {canWrite && (
                    <Button
                      type="button"
                      variant="outline"
                      className="col-span-2"
                      onClick={() => void regenerateMenu(menu)}
                      disabled={createMenu.isPending || deleteMenu.isPending}
                    >
                      <QrCode aria-hidden="true" />
                      {createMenu.isPending || deleteMenu.isPending
                        ? t("saving")
                        : t("regenerate")}
                    </Button>
                  )}
                  {canWrite && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEdit(menu)}
                    >
                      <Pencil aria-hidden="true" />
                      {t("edit")}
                    </Button>
                  )}
                  {canWrite && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void removeMenu(menu)}
                    >
                      <Trash2 aria-hidden="true" />
                      {t("delete")}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
