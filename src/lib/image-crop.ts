/*
 * Geometry and canvas work behind the photo crop screen.
 *
 * A crop is a zoom plus the image point that sits in the middle of the frame,
 * all relative to the image size. Nothing depends on screen pixels, so the
 * editor, the small previews and the exported file are guaranteed to show the
 * same area.
 */
import { MAX_IMAGE_FILE_BYTES } from "./image-utils";

export const MIN_CROP_ZOOM = 1;
export const MAX_CROP_ZOOM = 4;

/** `centerX`/`centerY` are 0–1 positions in the image. */
export interface Crop {
  zoom: number;
  centerX: number;
  centerY: number;
}

export const INITIAL_CROP: Crop = {
  zoom: MIN_CROP_ZOOM,
  centerX: 0.5,
  centerY: 0.5,
};

/** A decoded photo. The owner must release `url` with `closeCropSource`. */
export interface CropSource {
  url: string;
  name: string;
  image: HTMLImageElement;
  width: number;
  height: number;
}

/*
 * Image size in units of the frame. Zoom 1 is "cover": the image fills the
 * frame exactly, so an empty edge can never be saved.
 */
export function imageScale(
  zoom: number,
  imageAspect: number,
  frameAspect: number,
) {
  return imageAspect > frameAspect
    ? { width: (imageAspect / frameAspect) * zoom, height: zoom }
    : { width: zoom, height: (frameAspect / imageAspect) * zoom };
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Limits the zoom and keeps the frame inside the image. */
export function clampCrop(
  crop: Crop,
  imageAspect: number,
  frameAspect: number,
): Crop {
  const zoom = clamp(crop.zoom, MIN_CROP_ZOOM, MAX_CROP_ZOOM);
  const scale = imageScale(zoom, imageAspect, frameAspect);
  const halfX = 0.5 / scale.width;
  const halfY = 0.5 / scale.height;
  return {
    zoom,
    centerX: clamp(crop.centerX, halfX, 1 - halfX),
    centerY: clamp(crop.centerY, halfY, 1 - halfY),
  };
}

/** Moves the photo by a distance given in frame widths and heights. */
export function panCrop(
  crop: Crop,
  deltaX: number,
  deltaY: number,
  imageAspect: number,
  frameAspect: number,
): Crop {
  const scale = imageScale(crop.zoom, imageAspect, frameAspect);
  return clampCrop(
    {
      ...crop,
      centerX: crop.centerX - deltaX / scale.width,
      centerY: crop.centerY - deltaY / scale.height,
    },
    imageAspect,
    frameAspect,
  );
}

/** CSS that places the full image so that the frame shows the crop. */
export function cropImageStyle(
  crop: Crop,
  imageAspect: number,
  frameAspect: number,
) {
  const scale = imageScale(crop.zoom, imageAspect, frameAspect);
  return {
    width: `${scale.width * 100}%`,
    height: `${scale.height * 100}%`,
    left: `${(0.5 - crop.centerX * scale.width) * 100}%`,
    top: `${(0.5 - crop.centerY * scale.height) * 100}%`,
  };
}

/** The cropped area in image pixels. */
export function cropPixels(
  crop: Crop,
  imageWidth: number,
  imageHeight: number,
  frameAspect: number,
) {
  const scale = imageScale(crop.zoom, imageWidth / imageHeight, frameAspect);
  const width = imageWidth / scale.width;
  const height = imageHeight / scale.height;
  return {
    x: crop.centerX * imageWidth - width / 2,
    y: crop.centerY * imageHeight - height / 2,
    width,
    height,
  };
}

/*
 * Decodes a photo. An <img> is used instead of createImageBitmap because the
 * same element then feeds the canvas, and both apply the EXIF rotation of phone
 * photos in the same way. Rejects when the file is not a readable image.
 */
export async function openCropSource(file: File): Promise<CropSource> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return {
      url,
      name: file.name,
      image,
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function closeCropSource(source: CropSource) {
  URL.revokeObjectURL(source.url);
}

/*
 * Reads a stored photo so it can be cropped again. The image storage is another
 * origin and need not allow cross-origin reads, which would block both fetch
 * and canvas export. The Next.js image endpoint is same-origin and already
 * serves these photos. Width and quality must stay listed in next.config.ts.
 */
export async function fetchStoredImage(imageUrl: string): Promise<File> {
  const remote = /^https?:/i.test(imageUrl);
  const response = await fetch(
    remote
      ? `/_next/image?url=${encodeURIComponent(imageUrl)}&w=1920&q=90`
      : imageUrl,
  );
  if (!response.ok) throw new Error("Stored image could not be read");
  const blob = await response.blob();
  return new File([blob], "photo", { type: blob.type });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Image encoding failed")),
      type,
      0.9,
    ),
  );
}

function hasTransparency(context: CanvasRenderingContext2D) {
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  for (let alpha = 3; alpha < data.length; alpha += 4) {
    if (data[alpha] !== 255) return true;
  }
  return false;
}

/*
 * Draws the crop into a new file of at most `maxWidth` pixels; a small photo is
 * not enlarged. Photos become JPEG because a PNG of the same size can pass the
 * 2 MiB backend limit. Only a cut-out with transparent parts stays PNG, unless
 * it is too large for the backend; it then gets a white background.
 */
export async function renderCrop(
  source: CropSource,
  crop: Crop,
  frameAspect: number,
  maxWidth: number,
): Promise<File> {
  const area = cropPixels(crop, source.width, source.height, frameAspect);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(Math.min(maxWidth, area.width)));
  canvas.height = Math.max(1, Math.round(canvas.width / frameAspect));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.imageSmoothingQuality = "high";
  context.drawImage(
    source.image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const baseName = source.name.replace(/\.[^.]+$/, "") || "photo";
  if (hasTransparency(context)) {
    const png = await canvasToBlob(canvas, "image/png");
    if (png.size <= MAX_IMAGE_FILE_BYTES) {
      return new File([png], `${baseName}.png`, { type: "image/png" });
    }
    // Paints behind the existing pixels; JPEG would turn the gaps black.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const jpeg = await canvasToBlob(canvas, "image/jpeg");
  return new File([jpeg], `${baseName}.jpg`, { type: "image/jpeg" });
}
