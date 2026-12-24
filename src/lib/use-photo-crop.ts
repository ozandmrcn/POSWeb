/*
 * The steps every photo goes through before it is uploaded: choose a file (or
 * reopen the stored photo), crop and review it, then save. Nothing leaves the
 * device before `save`, and a failed upload keeps the crop open for a retry.
 *
 * The hook reports error kinds, not text, so each screen keeps its own
 * translations.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  closeCropSource,
  fetchStoredImage,
  openCropSource,
} from "./image-crop";
import type { CropSource } from "./image-crop";
import { MAX_SOURCE_IMAGE_BYTES, validateImageFile } from "./image-utils";

export type PhotoError =
  | "type"
  | "empty"
  | "heic"
  | "corrupt"
  /** The chosen file is too large to open. */
  | "sourceSize"
  /** The backend refused the size. */
  | "size"
  /** The stored photo could not be read for editing. */
  | "stored"
  | "disabled"
  | "failed";

function uploadErrorKind(error: unknown): PhotoError {
  const { status, code } = (error ?? {}) as { status?: number; code?: string };
  if (status === 503 || code === "FEATURE_DISABLED") return "disabled";
  if (status === 413 || code === "IMAGE_TOO_LARGE") return "size";
  if (status === 415 || code === "UNSUPPORTED_IMAGE_TYPE") return "type";
  if (code === "EMPTY_IMAGE_FILE") return "empty";
  if (code === "INVALID_IMAGE_FILE") return "corrupt";
  return "failed";
}

export function usePhotoCrop(upload: (file: File) => Promise<void>) {
  const [source, setSource] = useState<CropSource | null>(null);
  const [error, setError] = useState<PhotoError | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const current = useRef<CropSource | null>(null);
  // Counts requests, so a slow photo cannot replace a newer choice or reopen
  // the screen after it was left.
  const request = useRef(0);

  function show(next: CropSource | null) {
    if (current.current) closeCropSource(current.current);
    current.current = next;
    setSource(next);
  }

  useEffect(
    () => () => {
      request.current += 1;
      if (current.current) closeCropSource(current.current);
      current.current = null;
    },
    [],
  );

  async function open(load: () => Promise<File>, failure: PhotoError) {
    const id = ++request.current;
    setError(null);
    setIsOpening(true);
    try {
      const next = await openCropSource(await load());
      if (id === request.current) show(next);
      else closeCropSource(next);
    } catch {
      if (id === request.current) setError(failure);
    } finally {
      if (id === request.current) setIsOpening(false);
    }
  }

  return {
    source,
    error,
    isOpening,
    isSaving,
    /** Opens the crop screen for a file the user chose. */
    async pick(file: File) {
      const result = validateImageFile(file, MAX_SOURCE_IMAGE_BYTES);
      if (!result.ok) {
        setError(result.reason === "size" ? "sourceSize" : result.reason);
        return;
      }
      await open(() => Promise.resolve(file), "corrupt");
    },
    /** Opens the crop screen for a photo that is already on a server. */
    async edit(imageUrl: string) {
      await open(() => fetchStoredImage(imageUrl), "stored");
    },
    async save(render: () => Promise<File>) {
      setError(null);
      setIsSaving(true);
      try {
        await upload(await render());
        show(null);
      } catch (cause) {
        setError(uploadErrorKind(cause));
      } finally {
        setIsSaving(false);
      }
    },
    /** Leaves without saving; the stored photo stays as it is. */
    cancel() {
      request.current += 1;
      setIsOpening(false);
      setError(null);
      show(null);
    },
  };
}
