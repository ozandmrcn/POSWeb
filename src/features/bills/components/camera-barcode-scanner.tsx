/*
 * Camera barcode scanner shared by the bill, order and menu screens. The
 * decoder is loaded only after the user explicitly opens the scanner, and every
 * camera track is stopped when the dialog closes or the component unmounts.
 *
 * It uses the shared Dialog so it also works on top of another dialog (the
 * product editor): a plain overlay would be clipped or made inert there.
 */
"use client";

import { Camera, CircleAlert, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { IScannerControls } from "@zxing/browser";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type ScannerState =
  "starting" | "ready" | "permission" | "insecure" | "no-camera" | "error";

/** Browsers hide every camera from pages opened over plain http. */
function initialState(): ScannerState {
  if (typeof navigator !== "undefined" && navigator.mediaDevices)
    return "starting";
  return typeof window !== "undefined" && window.isSecureContext === false
    ? "insecure"
    : "no-camera";
}

/**
 * Frames without a readable barcode are normal; the decoder retries them. Use
 * getKind(), because `error.name` is a class name that production builds minify.
 */
const RETRIED_DECODE_ERRORS = new Set([
  "NotFoundException",
  "ChecksumException",
  "FormatException",
]);

interface CameraBarcodeScannerProps {
  open: boolean;
  onClose: () => void;
  onDetected: (barcode: string) => void;
  /**
   * Message namespace with the `camera*` copy. The decoder reads QR codes too,
   * so another screen can reuse the scanner with its own wording.
   */
  namespace?: "BillsPage" | "InviteScanner";
}

function stopVideoTracks(video: HTMLVideoElement | null) {
  if (!video) return;
  const stream = video?.srcObject;
  if (!(stream instanceof MediaStream)) return;
  for (const track of stream.getTracks()) track.stop();
  video.srcObject = null;
}

export function CameraBarcodeScanner({
  open,
  onClose,
  onDetected,
  namespace = "BillsPage",
}: CameraBarcodeScannerProps) {
  const t = useTranslations(namespace);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("cameraClose")}
        showCloseButton={false}
        dimParentDialog
        className="block rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] text-card-foreground shadow-2xl sm:p-7 md:rounded-3xl md:p-7"
      >
        <ScannerBody
          open={open}
          onClose={onClose}
          onDetected={onDetected}
          namespace={namespace}
        />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Mounted with the dialog popup, so the video element exists when the effect
 * starts the camera and every opening begins with a fresh state.
 */
function ScannerBody({
  open,
  onClose,
  onDetected,
  namespace = "BillsPage",
}: CameraBarcodeScannerProps) {
  const t = useTranslations(namespace);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const onCloseRef = useRef(onClose);
  const onDetectedRef = useRef(onDetected);
  const [state, setState] = useState<ScannerState>(initialState);

  useEffect(() => {
    onCloseRef.current = onClose;
    onDetectedRef.current = onDetected;
  }, [onClose, onDetected]);

  useEffect(() => {
    if (!open) return;

    let active = true;
    const video = videoRef.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      return () => undefined;
    }

    void import("@zxing/browser")
      .then(async ({ BrowserMultiFormatReader }) => {
        if (!active || !video) return;
        const reader = new BrowserMultiFormatReader();
        try {
          const controls = await reader.decodeFromVideoDevice(
            undefined,
            video,
            (result, error) => {
              if (!active) return;
              if (result) {
                const barcode = result.getText().trim();
                if (!barcode) return;
                active = false;
                controlsRef.current?.stop();
                stopVideoTracks(video);
                onDetectedRef.current(barcode);
                onCloseRef.current();
                return;
              }
              if (error && !RETRIED_DECODE_ERRORS.has(error.getKind())) {
                setState("error");
              }
            },
          );
          if (!active) {
            // Closed while the camera was still starting: release it now.
            controls.stop();
            stopVideoTracks(video);
            return;
          }
          controlsRef.current = controls;
          setState("ready");
        } catch (error) {
          if (!active) return;
          const name = error instanceof DOMException ? error.name : "";
          setState(
            name === "NotAllowedError" || name === "SecurityError"
              ? "permission"
              : name === "NotFoundError"
                ? "no-camera"
                : "error",
          );
        }
      })
      .catch(() => {
        if (active) setState("error");
      });

    return () => {
      active = false;
      controlsRef.current?.stop();
      controlsRef.current = null;
      stopVideoTracks(video);
    };
  }, [open]);

  const message =
    state === "permission"
      ? t("cameraPermission")
      : state === "insecure"
        ? t("cameraInsecure")
        : state === "no-camera"
          ? t("cameraNoCamera")
          : state === "error"
            ? t("cameraError")
            : state === "ready"
              ? t("cameraReady")
              : t("cameraStarting");

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("cameraEyebrow")}
          </p>
          <DialogTitle className="mt-2 text-2xl font-semibold">
            {t("cameraTitle")}
          </DialogTitle>
          <p className="mt-1 text-base text-muted-foreground">
            {t("cameraBody")}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("cameraClose")}
          className="grid size-11 shrink-0 place-items-center rounded-2xl border hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      <div className="relative mt-6 overflow-hidden rounded-3xl bg-foreground">
        <video
          ref={videoRef}
          className="aspect-[4/3] w-full object-cover"
          autoPlay
          muted
          playsInline
          aria-label={t("cameraPreview")}
        />
        <div className="pointer-events-none absolute inset-10 rounded-2xl border-2 border-primary shadow-[0_0_0_9999px_rgb(0_0_0/0.25)]" />
      </div>

      <div
        className="mt-4 flex items-start gap-3 rounded-2xl bg-accent/70 p-3"
        aria-live="polite"
      >
        {state === "starting" ? (
          <LoaderCircle
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 animate-spin"
          />
        ) : state === "ready" ? (
          <Camera
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-primary"
          />
        ) : (
          <CircleAlert
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-destructive"
          />
        )}
        <p className="text-base text-muted-foreground">{message}</p>
      </div>
    </>
  );
}
