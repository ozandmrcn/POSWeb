/*
 * Client-side image validation and (optional) resize utilities for the
 * product image upload (PLAN item 6.2).
 *
 * The backend upload endpoint (`PUT /v1/products/{id}/image`) accepts
 * JPEG/PNG/WebP and rejects anything else with 415, and files over 2 MiB
 * with 413. These helpers run on the client first so users get instant
 * feedback; the backend decision is still final.
 *
 * The optional resize uses the browser Canvas API (no new dependency) and
 * only runs when the caller passes a target size. When no target is given
 * the original File is returned unchanged.
 */

export const MAX_IMAGE_FILE_BYTES = 2 * 1024 * 1024; // 2 MiB (backend contract)

/*
 * Limit for a photo that is cropped and scaled down before the upload. Phone
 * photos are often larger than the 2 MiB upload limit, so they get more room;
 * the bound only protects the device from decoding huge files.
 */
export const MAX_SOURCE_IMAGE_BYTES = 25 * 1024 * 1024;

export type ImageFileError = "type" | "size" | "empty" | "heic" | "corrupt";

export type ImageFileValidationResult =
  { ok: true } | { ok: false; reason: ImageFileError };

/*
 * Validate a File object against the backend contract (synchronous checks):
 * - Must not be empty
 * - Must be JPEG, PNG, or WebP (not HEIC/HEIF)
 * - Must be within `maxBytes` (the 2 MiB upload limit by default)
 */
export function validateImageFile(
  file: File,
  maxBytes = MAX_IMAGE_FILE_BYTES,
): ImageFileValidationResult {
  if (file.size === 0) {
    return { ok: false, reason: "empty" };
  }
  if (file.type === "image/heic" || file.type === "image/heif") {
    return { ok: false, reason: "heic" };
  }
  if (
    !file.type ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  ) {
    return { ok: false, reason: "type" };
  }
  if (file.size > maxBytes) {
    return { ok: false, reason: "size" };
  }
  return { ok: true };
}

/*
 * Asynchronously validate that the file is a decodable image.
 * Attempts to create an ImageBitmap; if it fails, the file is likely
 * truncated or corrupt. This catches cases the synchronous check misses.
 * Returns the same result shape as validateImageFile.
 */
export async function validateImageFileAsync(
  file: File,
): Promise<ImageFileValidationResult> {
  const syncResult = validateImageFile(file);
  if (!syncResult.ok) {
    return syncResult;
  }

  try {
    const bitmap = await createImageBitmap(file);
    bitmap.close();
    return { ok: true };
  } catch {
    return { ok: false, reason: "corrupt" };
  }
}

/*
 * Optional canvas-based resize.
 *
 * When both `targetWidth` and `targetHeight` are provided the image is
 * scaled to fit within those bounds while preserving the aspect ratio
 * (the shorter side is scaled proportionally). Either dimension may be
 * omitted to maintain the original aspect ratio on that axis.
 *
 * The returned File always has type "image/png" so that the upload hook
 * sends a consistent Content-Type. The original file name is retained as
 * closely as possible.
 */
export async function resizeImageFile(
  file: File,
  targetWidth?: number,
  targetHeight?: number,
): Promise<File> {
  if (targetWidth == null && targetHeight == null) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const origW = bitmap.width;
  const origH = bitmap.height;

  let width = origW;
  let height = origH;

  if (targetWidth != null) {
    const ratio = targetWidth / origW;
    width = targetWidth;
    height = Math.max(1, Math.round(origH * ratio));
  }
  if (targetHeight != null) {
    const ratio = targetHeight / origH;
    height = targetHeight;
    width = Math.max(1, Math.round(origW * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) {
    return file;
  }

  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  const name =
    ext === ".jpg" || ext === ".jpeg"
      ? file.name.replace(/\.(jpe?g|png|webp)$/i, ".png")
      : file.name.replace(/\.(png|webp)$/i, ".png");

  return new File([blob], name, { type: "image/png" });
}
