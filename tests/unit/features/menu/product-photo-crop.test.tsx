// @vitest-environment jsdom
/*
 * Crop flow of the product photo: nothing is uploaded before the save button,
 * a failed upload can be retried, and the stored photo can be cropped again.
 * Decoding and drawing need a real browser and are covered by the e2e spec.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { ProductImageManager } from "@/features/menu/components/product-image-manager";
import * as imageCrop from "@/lib/image-crop";
import { MAX_SOURCE_IMAGE_BYTES } from "@/lib/image-utils";
import { createQueryClient } from "@/lib/query/create-query-client";

const upload = vi.fn();
vi.mock("@/features/menu/hooks/use-upload-product-image", () => ({
  useUploadProductImage: () => ({ mutateAsync: upload, isPending: false }),
}));
vi.mock("@/lib/image-crop", async (original) => ({
  ...(await original<typeof imageCrop>()),
  openCropSource: vi.fn(),
  closeCropSource: vi.fn(),
  fetchStoredImage: vi.fn(),
  renderCrop: vi.fn(),
}));

const STORED = "https://example.com/image.jpg";
const cropped = new File(["c"], "cropped.jpg", { type: "image/jpeg" });

function renderManager(currentImageUrl: string | null = null) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <ProductImageManager
          productId="prod-1"
          businessId="business-1"
          productName="Latte"
          canWrite
          currentImageUrl={currentImageUrl}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

function choose(file = new File(["x"], "a.jpg", { type: "image/jpeg" })) {
  fireEvent.change(screen.getByLabelText(enMessages.MenuPage.imageUploadAria), {
    target: { files: [file] },
  });
}

const cropDialog = () => screen.findByRole("dialog", { name: "Adjust photo" });
const button = (dialog: HTMLElement, name: string) =>
  within(dialog).getByRole("button", { name });

beforeEach(() => {
  let count = 0;
  vi.mocked(imageCrop.openCropSource).mockImplementation(async (file) => ({
    url: `blob:${++count}`,
    name: file.name,
    image: new Image(),
    width: 2000,
    height: 1000,
  }));
  vi.mocked(imageCrop.renderCrop).mockResolvedValue(cropped);
  upload.mockResolvedValue({ imageUrl: "https://example.com/new.jpg" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("product photo crop", () => {
  it("uploads the cropped file only after save", async () => {
    renderManager();
    choose();
    const dialog = await cropDialog();
    fireEvent.change(within(dialog).getByRole("slider"), {
      target: { value: "2" },
    });
    expect(upload).not.toHaveBeenCalled();

    fireEvent.click(button(dialog, "Save"));
    await waitFor(() =>
      expect(upload).toHaveBeenCalledWith({
        productId: "prod-1",
        file: cropped,
      }),
    );
    expect(vi.mocked(imageCrop.renderCrop).mock.calls[0].slice(1)).toEqual([
      { zoom: 2, centerX: 0.5, centerY: 0.5 },
      4 / 3,
      1200,
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("sends nothing when the screen is closed", async () => {
    renderManager();
    choose();
    fireEvent.click(button(await cropDialog(), "Close without saving"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(upload).not.toHaveBeenCalled();
    expect(imageCrop.closeCropSource).toHaveBeenCalled();
  });

  it("moves with the arrow keys and resets", async () => {
    renderManager();
    choose();
    const dialog = await cropDialog();
    const image = () =>
      within(dialog).getByTestId("crop-frame").querySelector("img")!;
    const start = image().style.left;
    fireEvent.keyDown(within(dialog).getByTestId("crop-stage"), {
      key: "ArrowRight",
    });
    expect(image().style.left).not.toBe(start);
    fireEvent.click(button(dialog, "Reset"));
    expect(image().style.left).toBe(start);
  });

  it("keeps the crop open after a failed upload", async () => {
    upload.mockRejectedValueOnce({ status: 503, code: "FEATURE_DISABLED" });
    renderManager();
    choose();
    const dialog = await cropDialog();
    fireEvent.click(button(dialog, "Save"));
    await within(dialog).findByText(enMessages.MenuPage.imageFeatureDisabled);
    fireEvent.click(button(dialog, "Save"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("opens the stored photo without choosing a file", async () => {
    vi.mocked(imageCrop.fetchStoredImage).mockResolvedValue(cropped);
    renderManager(STORED);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    await cropDialog();
    expect(imageCrop.fetchStoredImage).toHaveBeenCalledWith(STORED);
    expect(upload).not.toHaveBeenCalled();
  });

  it("explains when the stored photo cannot be read", async () => {
    vi.mocked(imageCrop.fetchStoredImage).mockRejectedValue(new Error("404"));
    renderManager(STORED);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    await screen.findByText(enMessages.ImageCrop.storedUnavailable);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("accepts phone photos above the upload limit, up to the source limit", async () => {
    renderManager();
    const sized = (size: number) => {
      const file = new File(["x"], "a.jpg", { type: "image/jpeg" });
      Object.defineProperty(file, "size", { value: size });
      return file;
    };
    choose(sized(MAX_SOURCE_IMAGE_BYTES + 1));
    await screen.findByText(enMessages.ImageCrop.sourceTooLarge);
    choose(sized(8 * 1024 * 1024));
    await cropDialog();
  });
});
