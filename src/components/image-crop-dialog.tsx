/*
 * Photo crop and review screen, shared by product photos and avatars.
 *
 * The bright area has the shape of the place the photo is shown in; the dimmed
 * edge is cut off. The previews below use the same crop at the sizes the app
 * really uses. Drag, pinch, wheel, slider and arrow keys all change one crop,
 * and only the save button hands a file to the caller.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { Check, ImageUp, Loader2, RotateCcw, ZoomIn } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  clampCrop,
  cropImageStyle,
  INITIAL_CROP,
  MAX_CROP_ZOOM,
  MIN_CROP_ZOOM,
  panCrop,
  renderCrop,
} from "@/lib/image-crop";
import type { Crop, CropSource } from "@/lib/image-crop";
import { cn } from "@/lib/utils";

export interface CropPreview {
  label: string;
  /** Classes of the box the app shows the photo in, including its size. */
  className: string;
}

export interface ImageCropDialogProps {
  source: CropSource;
  /** Width divided by height of the saved photo. */
  aspect: number;
  round?: boolean;
  /** Largest width of the saved photo in pixels. */
  maxWidth: number;
  previews: CropPreview[];
  error: string | null;
  isOpening: boolean;
  isSaving: boolean;
  onPickFile: (file: File) => void;
  onSave: (render: () => Promise<File>) => void;
  onCancel: () => void;
}

const ARROW_STEP = 0.05;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-ARROW_STEP, 0],
  ArrowRight: [ARROW_STEP, 0],
  ArrowUp: [0, -ARROW_STEP],
  ArrowDown: [0, ARROW_STEP],
};

function CroppedImage({
  source,
  crop,
  aspect,
}: {
  source: CropSource;
  crop: Crop;
  aspect: number;
}) {
  return (
    // next/image cannot optimize a local object URL and would fight the
    // percentage box that places the crop.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={source.url}
      alt=""
      draggable={false}
      className="pointer-events-none absolute max-w-none select-none"
      style={cropImageStyle(crop, source.width / source.height, aspect)}
    />
  );
}

export function ImageCropDialog(props: ImageCropDialogProps) {
  // A new photo starts with a fresh crop.
  return <CropEditor key={props.source.url} {...props} />;
}

function CropEditor({
  source,
  aspect,
  round = false,
  maxWidth,
  previews,
  error,
  isOpening,
  isSaving,
  onPickFile,
  onSave,
  onCancel,
}: ImageCropDialogProps) {
  const t = useTranslations("ImageCrop");
  const imageAspect = source.width / source.height;
  const [crop, setCrop] = useState<Crop>(() =>
    clampCrop(INITIAL_CROP, imageAspect, aspect),
  );
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const busy = isSaving || isOpening;

  function zoomBy(factor: number) {
    setCrop((value) =>
      clampCrop({ ...value, zoom: value.zoom * factor }, imageAspect, aspect),
    );
  }

  // React registers wheel listeners as passive, so the dialog would scroll
  // while zooming; only a native listener can prevent that.
  useEffect(() => {
    if (!stage || busy) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0015);
      setCrop((value) =>
        clampCrop({ ...value, zoom: value.zoom * factor }, imageAspect, aspect),
      );
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [stage, busy, imageAspect, aspect]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (busy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    const box = frameRef.current?.getBoundingClientRect();
    if (busy || !previous || !box?.width) return;
    const next = { x: event.clientX, y: event.clientY };
    // Two fingers share one movement: each contributes its part, so the photo
    // follows the middle point while their distance sets the zoom.
    const share = 1 / pointers.current.size;
    const other = [...pointers.current].find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    pointers.current.set(event.pointerId, next);
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      if (before > 0) zoomBy(after / before);
    }
    const deltaX = ((next.x - previous.x) * share) / box.width;
    const deltaY = ((next.y - previous.y) * share) / box.height;
    setCrop((value) => panCrop(value, deltaX, deltaY, imageAspect, aspect));
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = ARROWS[event.key];
    if (!step || busy) return;
    event.preventDefault();
    setCrop((value) => panCrop(value, ...step, imageAspect, aspect));
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSaving) onCancel();
      }}
    >
      <DialogContent
        closeLabel={t("close")}
        className="grid-cols-1 gap-3 md:max-w-2xl md:gap-4"
      >
        <DialogHeader className="pr-12">
          <DialogTitle className="text-lg">{t("title")}</DialogTitle>
          <DialogDescription className="[@media(max-height:480px)]:sr-only">
            {t("hint")}
          </DialogDescription>
        </DialogHeader>

        {/* From md the previews sit beside the photo, so they stay in view
            while it is moved. */}
        <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_14rem] md:gap-4">
          <div
            ref={setStage}
            role="group"
            tabIndex={0}
            aria-label={t("frameLabel")}
            aria-busy={busy}
            data-testid="crop-stage"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onKeyDown={onKeyDown}
            className="relative cursor-grab touch-none overflow-hidden rounded-xl bg-muted p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring active:cursor-grabbing"
          >
            <div
              ref={frameRef}
              data-testid="crop-frame"
              className="relative mx-auto [--crop-height:30dvh] md:[--crop-height:40dvh]"
              style={{
                aspectRatio: aspect,
                // Leaves room for the controls on short and landscape screens.
                width: `min(100%, calc(var(--crop-height) * ${aspect}))`,
              }}
            >
              <CroppedImage source={source} crop={crop} aspect={aspect} />
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-0 shadow-[0_0_0_100vmax_rgb(0_0_0/0.6)] ring-2 ring-white",
                  round ? "rounded-full" : "rounded-lg",
                )}
              />
            </div>
          </div>

          <div className="grid min-w-0 content-start gap-3">
            <div className="flex items-center gap-3">
              <ZoomIn aria-hidden="true" className="size-5 shrink-0" />
              <input
                type="range"
                min={MIN_CROP_ZOOM}
                max={MAX_CROP_ZOOM}
                step={0.01}
                value={crop.zoom}
                disabled={busy}
                aria-label={t("zoom")}
                onChange={(event) => {
                  const zoom = Number(event.target.value);
                  setCrop((value) =>
                    clampCrop({ ...value, zoom }, imageAspect, aspect),
                  );
                }}
                className="h-11 min-w-0 flex-1 accent-primary"
              />
              <Button
                variant="outline"
                size="icon"
                aria-label={t("reset")}
                title={t("reset")}
                disabled={busy}
                onClick={() =>
                  setCrop(clampCrop(INITIAL_CROP, imageAspect, aspect))
                }
              >
                <RotateCcw aria-hidden="true" />
              </Button>
            </div>

            <section aria-label={t("previewTitle")} className="grid gap-2">
              <h3 className="font-semibold">{t("previewTitle")}</h3>
              <ul className="flex flex-wrap items-end gap-4">
                {previews.map((preview) => (
                  <li
                    key={preview.label}
                    className="grid justify-items-center gap-1"
                  >
                    <div
                      data-testid="crop-preview"
                      className={cn(
                        "relative flex items-center justify-center overflow-hidden bg-muted",
                        preview.className,
                      )}
                    >
                      {/* The saved photo, centered and cut like object-cover. All
                      preview boxes are at most as wide as the photo. */}
                      <div
                        className="relative h-full shrink-0 overflow-hidden"
                        style={{ aspectRatio: aspect }}
                      >
                        <CroppedImage
                          source={source}
                          crop={crop}
                          aspect={aspect}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {preview.label}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        {error && <Banner variant="error" title={error} />}

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={t("chooseOther")}
          tabIndex={-1}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Allows choosing the same file again.
            event.target.value = "";
            if (file) onPickFile(file);
          }}
        />
        <div className="sticky -bottom-[max(1rem,env(safe-area-inset-bottom,0px))] z-10 -mx-4 -mb-[max(1rem,env(safe-area-inset-bottom,0px))] grid grid-cols-2 gap-2 border-t bg-popover p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] md:-bottom-4 md:-mb-4 md:pb-4">
          <Button
            variant="outline"
            size="lg"
            className="px-2"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            {isOpening ? (
              <Loader2 aria-hidden="true" className="animate-spin" />
            ) : (
              <ImageUp aria-hidden="true" />
            )}
            {t("chooseOther")}
          </Button>
          <Button
            size="lg"
            className="px-2"
            disabled={busy}
            onClick={() =>
              onSave(() => renderCrop(source, crop, aspect, maxWidth))
            }
          >
            {isSaving ? (
              <Loader2 aria-hidden="true" className="animate-spin" />
            ) : (
              <Check aria-hidden="true" />
            )}
            {isSaving ? t("saving") : t("save")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
