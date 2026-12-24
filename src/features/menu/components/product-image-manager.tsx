/*
 * Product image manager (PLAN item 6.2).
 *
 * Provides the full product image workflow inside the product editor:
 * - Shows the current image (or placeholder when null) via ProductImage
 * - Every upload goes through the crop screen first (JPEG/PNG/WebP); nothing is
 *   sent before the user saves the crop
 * - Crop the current photo again without choosing a new file
 * - Delete the current image
 * - Set a default image from the shared library
 * - Generate an AI preview and confirm it
 * - Handles 503 FEATURE_DISABLED gracefully for every image endpoint.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ImageOff,
  Image as ImageIcon,
  Crop as CropIcon,
  Trash2,
  Sparkles,
  Check,
  Loader2,
} from "lucide-react";
import { usePhotoCrop, type PhotoError } from "@/lib/use-photo-crop";
import { ImageCropDialog } from "@/components/image-crop-dialog";
import { ProductImage } from "@/components/product-image";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useUploadProductImage } from "@/features/menu/hooks/use-upload-product-image";
import { useDeleteProductImage } from "@/features/menu/hooks/use-delete-product-image";
import { useSetDefaultProductImage } from "@/features/menu/hooks/use-set-default-product-image";
import { useListDefaultProductImages } from "@/features/menu/hooks/use-list-default-product-images";
import { useGenerateProductImage } from "@/features/menu/hooks/use-generate-product-image";
import { useConfirmProductImageFromPreview } from "@/features/menu/hooks/use-confirm-product-image-from-preview";
import type { DefaultProductImage } from "@/lib/api/types";

export interface ProductImageManagerProps {
  productId: string;
  businessId: string | null;
  currentImageUrl: string | null;
  productName: string;
  canWrite: boolean;
  onImageChange?: (imageUrl: string | null) => void;
}

export function ProductImageManager({
  productId,
  businessId,
  currentImageUrl,
  productName,
  canWrite,
  onImageChange,
}: ProductImageManagerProps) {
  const t = useTranslations("MenuPage");
  const cropT = useTranslations("ImageCrop");
  const locale = useLocale();

  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [setDefaultError, setSetDefaultError] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [showDefaultPicker, setShowDefaultPicker] = useState(false);
  const [selectedDefaultImage, setSelectedDefaultImage] =
    useState<DefaultProductImage | null>(null);
  const selectedDefaultPreviewRef = useRef<HTMLDivElement>(null);
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [showGeneratePreview, setShowGeneratePreview] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [generatePrompt, setGeneratePrompt] = useState("");
  const [previewExpiresAt, setPreviewExpiresAt] = useState<string | null>(null);

  const uploadMutate = useUploadProductImage({ businessId });
  const deleteMutate = useDeleteProductImage({ businessId });
  const setDefaultMutate = useSetDefaultProductImage({ businessId });
  const generateMutate = useGenerateProductImage({ businessId });
  const confirmMutate = useConfirmProductImageFromPreview({ businessId });

  const photo = usePhotoCrop(async (file) => {
    const result = await uploadMutate.mutateAsync({ productId, file });
    if (result?.imageUrl) {
      onImageChange?.(result.imageUrl as unknown as string);
    }
  });
  const uploadError = photo.error && photoErrorText(photo.error);

  const { data: defaultImagesData, isLoading: defaultImagesLoading } =
    useListDefaultProductImages({ businessId, enabled: showDefaultPicker });

  useEffect(() => {
    if (!selectedDefaultImage) return;
    selectedDefaultPreviewRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "nearest",
    });
  }, [selectedDefaultImage]);

  function photoErrorText(kind: PhotoError): string {
    switch (kind) {
      case "disabled":
        return t("imageFeatureDisabled");
      case "size":
        return t("imageTooLarge");
      case "type":
        return t("imageInvalidType");
      case "empty":
        return t("imageEmptyFile");
      case "corrupt":
        return t("imageCorruptFile");
      case "heic":
        return t("imageHeicUnsupported");
      case "sourceSize":
        return cropT("sourceTooLarge");
      case "stored":
        return cropT("storedUnavailable");
      default:
        return t("imageUploadFailed");
    }
  }

  function handleDeleteError(err: unknown): string {
    const apiErr = err as { status?: number; code?: string };
    if (apiErr?.status === 503 || apiErr?.code === "FEATURE_DISABLED") {
      return t("imageFeatureDisabled");
    }
    return t("imageDeleteFailed");
  }

  function handleSetDefaultError(err: unknown): string {
    const apiErr = err as { status?: number; code?: string };
    if (apiErr?.status === 503 || apiErr?.code === "FEATURE_DISABLED") {
      return t("imageFeatureDisabled");
    }
    return t("imageSetDefaultFailed");
  }

  function handleGenerateError(err: unknown): string {
    const apiErr = err as { status?: number; code?: string };
    if (apiErr?.status === 503 || apiErr?.code === "FEATURE_DISABLED") {
      return t("imageFeatureDisabled");
    }
    if (
      apiErr?.status === 429 ||
      apiErr?.code === "IMAGE_GENERATION_LIMIT_EXCEEDED"
    ) {
      return t("imageGenerationLimit");
    }
    return t("imageGenerateFailed");
  }

  function handleConfirmError(err: unknown): string {
    const apiErr = err as { status?: number; code?: string };
    if (apiErr?.status === 503 || apiErr?.code === "FEATURE_DISABLED") {
      return t("imageFeatureDisabled");
    }
    return t("imageConfirmFailed");
  }

  async function onDelete() {
    setDeleteError(null);
    try {
      await deleteMutate.mutateAsync({ productId });
      onImageChange?.(null);
    } catch (err) {
      setDeleteError(handleDeleteError(err));
    }
  }

  async function onSetDefault(defaultImage: DefaultProductImage) {
    setSetDefaultError(null);
    try {
      const result = await setDefaultMutate.mutateAsync({
        productId,
        input: { id: defaultImage.id },
      });
      if (result?.imageUrl) {
        onImageChange?.(result.imageUrl as unknown as string);
      }
      setShowDefaultPicker(false);
    } catch (err) {
      setSetDefaultError(handleSetDefaultError(err));
    }
  }

  async function onGenerate() {
    setGenerateError(null);
    try {
      const result = await generateMutate.mutateAsync({
        input: { prompt: generatePrompt.trim() },
      });
      if (result?.previewId && result?.previewUrl) {
        setPreviewId(result.previewId);
        setPreviewUrl(result.previewUrl);
        setPreviewExpiresAt(result.expiresAt ?? null);
        setShowGeneratePreview(true);
        setShowGenerateDialog(false);
      }
    } catch (err) {
      setGenerateError(handleGenerateError(err));
    }
  }

  async function onConfirmPreview() {
    if (!previewId) return;
    setConfirmError(null);
    try {
      const result = await confirmMutate.mutateAsync({
        productId,
        input: { previewId },
      });
      if (result?.imageUrl) {
        onImageChange?.(result.imageUrl as unknown as string);
      }
      setShowGeneratePreview(false);
      setPreviewId(null);
      setPreviewUrl(null);
      setPreviewExpiresAt(null);
      setGeneratePrompt("");
    } catch (err) {
      setConfirmError(handleConfirmError(err));
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{t("imageSectionTitle")}</h3>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            {/* Default image picker */}
            <Dialog
              open={showDefaultPicker}
              onOpenChange={(open) => {
                setShowDefaultPicker(open);
                if (!open) setSelectedDefaultImage(null);
              }}
            >
              <DialogTrigger
                render={
                  <Button variant="outline" size="sm">
                    <ImageIcon className="size-4 mr-1" />
                    {t("imageSetDefault")}
                  </Button>
                }
              />
              <DialogContent
                closeLabel={t("close")}
                className="sm:max-w-[720px]"
              >
                <DialogHeader>
                  <DialogTitle>{t("imageSetDefaultTitle")}</DialogTitle>
                </DialogHeader>
                <div className="grid max-h-[70vh] gap-4 overflow-auto py-4">
                  {defaultImagesLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="size-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {defaultImagesData?.data?.map((img) => {
                          const selected = selectedDefaultImage?.id === img.id;
                          return (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => setSelectedDefaultImage(img)}
                              aria-label={`${img.nameEn} (${img.nameTr})`}
                              aria-pressed={selected}
                              className={`overflow-hidden rounded-2xl border bg-muted text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring ${selected ? "border-primary ring-2 ring-primary/30" : "hover:border-primary/50"}`}
                            >
                              <ProductImage
                                src={img.imageUrl}
                                alt={img.nameEn}
                                className="aspect-square w-full object-cover"
                              />
                              <span className="flex min-h-12 items-center justify-between gap-2 px-3 py-2 text-sm font-medium">
                                <span className="min-w-0 truncate">
                                  {img.nameEn}
                                </span>
                                {selected && (
                                  <Check
                                    className="size-4 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {selectedDefaultImage && (
                        <div
                          ref={selectedDefaultPreviewRef}
                          className="grid grid-cols-1 gap-4 rounded-2xl border bg-background p-4 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center"
                        >
                          <ProductImage
                            src={selectedDefaultImage.imageUrl}
                            alt={selectedDefaultImage.nameEn}
                            className="aspect-square w-full rounded-xl object-cover"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold">
                              {selectedDefaultImage.nameEn}
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {selectedDefaultImage.nameTr}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="lg"
                                disabled={setDefaultMutate.isPending}
                                onClick={() => {
                                  void photo.edit(
                                    selectedDefaultImage.imageUrl,
                                  );
                                  setShowDefaultPicker(false);
                                  setSelectedDefaultImage(null);
                                }}
                              >
                                <CropIcon aria-hidden="true" />
                                {cropT("edit")}
                              </Button>
                              <Button
                                type="button"
                                size="lg"
                                onClick={() =>
                                  void onSetDefault(selectedDefaultImage)
                                }
                                disabled={setDefaultMutate.isPending}
                              >
                                {setDefaultMutate.isPending
                                  ? t("imageApplyingDefault")
                                  : t("imageApplyDefault")}
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                      {!defaultImagesData?.data?.length && (
                        <div className="text-center text-muted-foreground py-8">
                          {t("imageNoDefaults")}
                        </div>
                      )}
                    </>
                  )}
                  {setDefaultError && (
                    <Banner variant="error" title={setDefaultError} />
                  )}
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowDefaultPicker(false)}
                  >
                    {t("cancel")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Generate AI image (prompt entry) */}
            <Dialog
              open={showGenerateDialog}
              onOpenChange={setShowGenerateDialog}
            >
              <DialogTrigger
                render={
                  <Button variant="outline" size="sm">
                    <Sparkles className="size-4 mr-1" />
                    {t("imageGenerateAI")}
                  </Button>
                }
              />
              <DialogContent
                closeLabel={t("close")}
                className="sm:max-w-[400px]"
              >
                <DialogHeader>
                  <DialogTitle>{t("imageGenerateTitle")}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <label className="flex flex-col gap-2 text-base font-medium">
                    {t("imageGeneratePromptLabel")}
                    <input
                      value={generatePrompt}
                      onChange={(e) => setGeneratePrompt(e.target.value)}
                      maxLength={120}
                      placeholder={t("imageGeneratePromptPlaceholder")}
                      className="min-h-12 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      autoFocus
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("imageGeneratePromptHint")}
                    </p>
                  </label>
                  {generateError && (
                    <Banner variant="error" title={generateError} />
                  )}
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowGenerateDialog(false)}
                  >
                    {t("cancel")}
                  </Button>
                  <Button
                    size="sm"
                    onClick={onGenerate}
                    disabled={
                      generateMutate.isPending || !generatePrompt.trim()
                    }
                  >
                    {generateMutate.isPending ? (
                      <>
                        <Loader2 className="size-4 mr-1 animate-spin" />
                        {t("generating")}
                      </>
                    ) : (
                      t("generate")
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      <div className="relative aspect-[4/3] w-full min-w-0 overflow-hidden rounded-lg bg-muted">
        {currentImageUrl ? (
          <ProductImage
            src={currentImageUrl}
            alt={productName}
            className="w-full h-full"
          />
        ) : (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center text-muted-foreground"
          >
            <ImageOff className="size-10" />
          </span>
        )}
        {canWrite && (
          <>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                // Allows choosing the same file again after a cancel.
                e.target.value = "";
                if (file) void photo.pick(file);
              }}
              className="absolute inset-0 opacity-0 cursor-pointer"
              aria-label={t("imageUploadAria")}
            />
            <div className="absolute inset-0 flex flex-wrap items-end gap-2 p-2 pointer-events-none">
              <span className="pointer-events-auto">
                <Button
                  variant="default"
                  size="sm"
                  className="opacity-90 hover:opacity-100"
                  onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = "image/jpeg,image/png,image/webp";
                    input.onchange = () =>
                      input.files?.[0] && void photo.pick(input.files[0]);
                    input.click();
                  }}
                >
                  <ImageIcon className="size-4 mr-1" />
                  {t("imageUpload")}
                </Button>
              </span>
              {currentImageUrl && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="pointer-events-auto"
                  onClick={() => void photo.edit(currentImageUrl)}
                  disabled={photo.isOpening}
                >
                  {photo.isOpening ? (
                    <Loader2 className="size-4 mr-1 animate-spin" />
                  ) : (
                    <CropIcon className="size-4 mr-1" />
                  )}
                  {cropT("edit")}
                </Button>
              )}
              {currentImageUrl && (
                <Button
                  variant="destructive"
                  size="sm"
                  // Without its own pointer events the click would fall through
                  // to the file input that covers the photo.
                  className="pointer-events-auto ml-auto bg-background/90"
                  aria-label={cropT("delete")}
                  onClick={onDelete}
                  disabled={deleteMutate.isPending}
                >
                  {deleteMutate.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </Button>
              )}
            </div>
          </>
        )}
      </div>

      {((!photo.source && uploadError) ||
        deleteError ||
        setDefaultError ||
        generateError ||
        confirmError) && (
        <Banner
          variant="error"
          title={
            uploadError ||
            deleteError ||
            setDefaultError ||
            generateError ||
            confirmError
          }
        />
      )}

      {photo.source && (
        <ImageCropDialog
          source={photo.source}
          aspect={4 / 3}
          maxWidth={1200}
          previews={[
            // The order screen card, the lists and the public QR menu.
            { label: cropT("previewOrder"), className: "h-24 w-32 rounded-lg" },
            { label: cropT("previewQrMenu"), className: "size-24 rounded-2xl" },
            {
              label: cropT("previewList"),
              className: "h-[2.625rem] w-14 rounded-lg",
            },
          ]}
          error={uploadError}
          isOpening={photo.isOpening}
          isSaving={photo.isSaving}
          onPickFile={(file) => void photo.pick(file)}
          onSave={(render) => void photo.save(render)}
          onCancel={photo.cancel}
        />
      )}

      {/* Preview confirmation */}
      <Dialog open={showGeneratePreview} onOpenChange={setShowGeneratePreview}>
        <DialogContent closeLabel={t("close")} className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{t("imagePreviewTitle")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {previewUrl && (
              <ProductImage
                src={previewUrl}
                alt={t("imagePreviewAlt", { name: productName })}
              />
            )}
            {previewExpiresAt && (
              <div className="text-xs text-muted-foreground">
                {t("imagePreviewExpires", {
                  expiresAt: new Date(previewExpiresAt).toLocaleString(locale),
                })}
              </div>
            )}
            {confirmError && <Banner variant="error" title={confirmError} />}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowGeneratePreview(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!previewUrl) return;
                setShowGeneratePreview(false);
                void photo.edit(previewUrl);
              }}
              disabled={confirmMutate.isPending || !previewUrl}
            >
              <CropIcon className="size-4 mr-1" />
              {cropT("edit")}
            </Button>
            <Button
              size="sm"
              onClick={onConfirmPreview}
              disabled={confirmMutate.isPending || !previewId}
            >
              {confirmMutate.isPending ? (
                <>
                  <Loader2 className="size-4 mr-1 animate-spin" />
                  {t("confirming")}
                </>
              ) : (
                t("confirm")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
