/*
 * Camera barcode scanner for the bill workspace. The decoder is loaded only
 * after the user explicitly opens the scanner, and every camera track is
 * stopped when the dialog closes or the component unmounts.
 */
"use client";

import { Camera, CircleAlert, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { IScannerControls } from "@zxing/browser";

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

interface CameraBarcodeScannerProps {
  open: boolean;
  onClose: () => void;
  onDetected: (barcode: string) => void;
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
}: CameraBarcodeScannerProps) {
  const t = useTranslations("BillsPage");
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
          controlsRef.current = await reader.decodeFromVideoDevice(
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
              if (error && error.name !== "NotFoundException") {
                setState("error");
              }
            },
          );
          if (active) setState("ready");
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

  if (!open) return null;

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
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/60 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="camera-barcode-title"
        className="w-full max-w-lg rounded-3xl border bg-card p-5 text-card-foreground shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              {t("cameraEyebrow")}
            </p>
            <h2
              id="camera-barcode-title"
              className="mt-2 text-2xl font-semibold"
            >
              {t("cameraTitle")}
            </h2>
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
      </section>
    </div>
  );
}
