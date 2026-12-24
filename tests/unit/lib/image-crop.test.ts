// @vitest-environment jsdom
/*
 * Crop geometry and export: the frame can never leave the photo, the editor and
 * the exported pixels describe the same area, and the file fits the backend.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clampCrop,
  cropImageStyle,
  cropPixels,
  fetchStoredImage,
  INITIAL_CROP,
  panCrop,
  renderCrop,
  type CropSource,
} from "@/lib/image-crop";
import { MAX_IMAGE_FILE_BYTES } from "@/lib/image-utils";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("crop geometry", () => {
  it("starts with the centered area that object-cover shows", () => {
    expect(cropPixels(INITIAL_CROP, 2000, 1000, 1)).toEqual({
      x: 500,
      y: 0,
      width: 1000,
      height: 1000,
    });
    expect(cropPixels(INITIAL_CROP, 900, 1200, 4 / 3)).toEqual({
      x: 0,
      y: 262.5,
      width: 900,
      height: 675,
    });
  });

  it("stops at the edge of the photo when it is dragged too far", () => {
    const right = panCrop(INITIAL_CROP, 50, 50, 2, 1);
    expect(cropPixels(right, 2000, 1000, 1)).toMatchObject({ x: 0, y: 0 });
    const left = panCrop(INITIAL_CROP, -50, -50, 2, 1);
    expect(cropPixels(left, 2000, 1000, 1)).toMatchObject({ x: 1000, y: 0 });
  });

  it("limits the zoom and moves back inside after zooming out", () => {
    expect(clampCrop({ ...INITIAL_CROP, zoom: 99 }, 1, 1).zoom).toBe(4);
    expect(clampCrop({ zoom: 0.2, centerX: 0.1, centerY: 0.9 }, 1, 1)).toEqual(
      INITIAL_CROP,
    );
  });

  it("shows the same area on screen as in the exported pixels", () => {
    const crop = clampCrop({ zoom: 2, centerX: 0.3, centerY: 0.6 }, 1.5, 1);
    const style = cropImageStyle(crop, 1.5, 1);
    const area = cropPixels(crop, 1500, 1000, 1);
    // The left edge of the frame, measured in image widths.
    expect(-parseFloat(style.left) / parseFloat(style.width)).toBeCloseTo(
      area.x / 1500,
    );
    expect(-parseFloat(style.top) / parseFloat(style.height)).toBeCloseTo(
      area.y / 1000,
    );
    expect(100 / parseFloat(style.width)).toBeCloseTo(area.width / 1500);
  });
});

describe("renderCrop", () => {
  const source = {
    url: "blob:x",
    name: "latte.heic.png",
    image: {},
    width: 4000,
    height: 3000,
  } as CropSource;

  function stubCanvas(alpha: number, pngSize = 10) {
    const context = {
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, alpha]) }),
    } as Record<string, unknown>;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      function (this: HTMLCanvasElement) {
        context.canvas = this;
        return context as never;
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (done, type) => {
        const size = type === "image/png" ? pngSize : 10;
        done(new Blob([new Uint8Array(size)], { type }));
      },
    );
    return context;
  }

  it("exports the framed area as a JPEG of the target width", async () => {
    const context = stubCanvas(255);
    const crop = { zoom: 2, centerX: 0.25, centerY: 0.25 };
    const file = await renderCrop(source, crop, 4 / 3, 1200);
    expect(file.type).toBe("image/jpeg");
    expect(file.name).toBe("latte.heic.jpg");
    expect(context.drawImage).toHaveBeenCalledWith(
      source.image,
      0,
      0,
      2000,
      1500,
      0,
      0,
      1200,
      900,
    );
  });

  it("does not enlarge a small photo", async () => {
    const context = stubCanvas(255);
    const small = { ...source, width: 400, height: 300 };
    await renderCrop(small, INITIAL_CROP, 4 / 3, 1200);
    expect((context.canvas as HTMLCanvasElement).width).toBe(400);
  });

  it("keeps transparency, unless the PNG passes the upload limit", async () => {
    stubCanvas(0);
    const kept = await renderCrop(source, INITIAL_CROP, 1, 512);
    expect(kept.type).toBe("image/png");

    vi.restoreAllMocks();
    const context = stubCanvas(0, MAX_IMAGE_FILE_BYTES + 1);
    const flattened = await renderCrop(source, INITIAL_CROP, 1, 512);
    expect(flattened.type).toBe("image/jpeg");
    expect(context.fillRect).toHaveBeenCalled();
  });
});

describe("fetchStoredImage", () => {
  it("reads a remote photo through the same-origin image endpoint", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("x", { headers: { "Content-Type": "image/webp" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const file = await fetchStoredImage("https://img.example.test/a b.png");
    expect(fetchMock).toHaveBeenCalledWith(
      "/_next/image?url=https%3A%2F%2Fimg.example.test%2Fa%20b.png&w=1920&q=90",
    );
    expect(file.type).toBe("image/webp");
  });

  it("rejects when the photo is gone", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    await expect(fetchStoredImage("https://x.test/a.png")).rejects.toThrow();
  });
});
