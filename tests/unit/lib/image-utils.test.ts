// @vitest-environment jsdom
/*
 * Unit tests for image-utils.ts (PLAN item 6.2).
 *
 * Tests the client-side validation and resize helpers that run before
 * product image uploads. These ensure instant user feedback while the
 * backend remains the final authority.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  validateImageFile,
  resizeImageFile,
  MAX_IMAGE_FILE_BYTES,
} from "@/lib/image-utils";

describe("validateImageFile", () => {
  it("accepts JPEG files under 2 MiB", () => {
    const file = new File(["x".repeat(1000)], "test.jpg", {
      type: "image/jpeg",
    });
    expect(validateImageFile(file)).toEqual({ ok: true });
  });

  it("accepts PNG files under 2 MiB", () => {
    const file = new File(["x".repeat(1000)], "test.png", {
      type: "image/png",
    });
    expect(validateImageFile(file)).toEqual({ ok: true });
  });

  it("accepts WebP files under 2 MiB", () => {
    const file = new File(["x".repeat(1000)], "test.webp", {
      type: "image/webp",
    });
    expect(validateImageFile(file)).toEqual({ ok: true });
  });

  it("rejects unsupported MIME types (e.g. image/gif)", () => {
    const file = new File(["x".repeat(1000)], "test.gif", {
      type: "image/gif",
    });
    expect(validateImageFile(file)).toEqual({ ok: false, reason: "type" });
  });

  it("rejects missing MIME type", () => {
    const file = new File(["x".repeat(1000)], "test.jpg", { type: "" });
    expect(validateImageFile(file)).toEqual({ ok: false, reason: "type" });
  });

  it("rejects files over 2 MiB", () => {
    const file = new File(["x".repeat(MAX_IMAGE_FILE_BYTES + 1)], "test.jpg", {
      type: "image/jpeg",
    });
    expect(validateImageFile(file)).toEqual({ ok: false, reason: "size" });
  });

  it("accepts files exactly at 2 MiB", () => {
    const file = new File(["x".repeat(MAX_IMAGE_FILE_BYTES)], "test.jpg", {
      type: "image/jpeg",
    });
    expect(validateImageFile(file)).toEqual({ ok: true });
  });
});

describe("resizeImageFile", () => {
  it("returns the original file when no target dimensions are given", async () => {
    const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
    const result = await resizeImageFile(file);
    expect(result).toBe(file);
  });

  const mockCreateImageBitmap = vi.fn();

  beforeEach(() => {
    Object.defineProperty(window, "createImageBitmap", {
      writable: true,
      configurable: true,
      value: mockCreateImageBitmap,
    });
    mockCreateImageBitmap.mockReset();
    mockCreateImageBitmap.mockResolvedValue({
      width: 1000,
      height: 1000,
      close: vi.fn(),
    } as unknown as ImageBitmap);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resizes to fit within target width preserving aspect ratio", async () => {
    const canvas = document.createElement("canvas");
    const drawImageSpy = vi.fn();
    const toBlobSpy = vi.fn((cb: (blob: Blob | null) => void) => {
      cb(new Blob(["resized"], { type: "image/png" }));
    });

    vi.spyOn(canvas, "getContext").mockReturnValue({
      drawImage: drawImageSpy,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(canvas, "toBlob").mockImplementation(toBlobSpy);
    vi.spyOn(document, "createElement").mockReturnValue(canvas);

    mockCreateImageBitmap.mockResolvedValue({
      width: 2000,
      height: 1000,
      close: vi.fn(),
    } as unknown as ImageBitmap);

    const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
    const result = await resizeImageFile(file, 1000, 500);

    expect(mockCreateImageBitmap).toHaveBeenCalledWith(file);
    expect(result.type).toBe("image/png");
    expect(result.name).toBe("test.png");
  });

  it("resizes to fit within target height preserving aspect ratio", async () => {
    const canvas = document.createElement("canvas");
    vi.spyOn(canvas, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(canvas, "toBlob").mockImplementation((cb) => {
      cb(new Blob(["resized"], { type: "image/png" }));
    });
    vi.spyOn(document, "createElement").mockReturnValue(canvas);

    mockCreateImageBitmap.mockResolvedValue({
      width: 1000,
      height: 2000,
      close: vi.fn(),
    } as unknown as ImageBitmap);

    const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
    const result = await resizeImageFile(file, 1000, 500);

    expect(result.type).toBe("image/png");
  });

  it("returns original file if canvas context is unavailable", async () => {
    mockCreateImageBitmap.mockResolvedValue({
      width: 1000,
      height: 1000,
      close: vi.fn(),
    } as unknown as ImageBitmap);

    const canvas = document.createElement("canvas");
    vi.spyOn(canvas, "getContext").mockReturnValue(null);
    vi.spyOn(document, "createElement").mockReturnValue(canvas);

    const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
    const result = await resizeImageFile(file, 500, 500);

    expect(result).toBe(file);
  });

  it("returns original file if toBlob returns null", async () => {
    mockCreateImageBitmap.mockResolvedValue({
      width: 1000,
      height: 1000,
      close: vi.fn(),
    } as unknown as ImageBitmap);

    const canvas = document.createElement("canvas");
    vi.spyOn(canvas, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(canvas, "toBlob").mockImplementation((cb) => {
      cb(null);
    });
    vi.spyOn(document, "createElement").mockReturnValue(canvas);

    const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
    const result = await resizeImageFile(file, 500, 500);

    expect(result).toBe(file);
  });
});
