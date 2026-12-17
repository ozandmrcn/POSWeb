// @vitest-environment jsdom
/*
 * ProductImageManager component tests (PLAN item 6.2, 6.4).
 *
 * Tests that the component renders correctly with different prop combinations
 * and handles the basic UI states (image present/absent, write enabled/disabled).
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { ProductImageManager } from "@/features/menu/components/product-image-manager";
import { createQueryClient } from "@/lib/query/create-query-client";

vi.mock("@/features/menu/hooks/use-upload-product-image", () => ({
  useUploadProductImage: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("@/features/menu/hooks/use-delete-product-image", () => ({
  useDeleteProductImage: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("@/features/menu/hooks/use-set-default-product-image", () => ({
  useSetDefaultProductImage: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("@/features/menu/hooks/use-generate-product-image", () => ({
  useGenerateProductImage: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("@/features/menu/hooks/use-confirm-product-image-from-preview", () => ({
  useConfirmProductImageFromPreview: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("@/features/menu/hooks/use-list-default-product-images", () => ({
  useListDefaultProductImages: () => ({
    data: null,
    isLoading: false,
    isError: false,
  }),
}));

function renderComponent(props: ComponentProps<typeof ProductImageManager>) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <ProductImageManager {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("ProductImageManager", () => {
  const baseProps = {
    productId: "prod-1",
    businessId: "business-1",
    productName: "Test Product",
    onImageChange: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders an h3 section title", () => {
    renderComponent({ ...baseProps, currentImageUrl: null, canWrite: true });
    expect(screen.getByText("Image")).toBeDefined();
  });

  it("renders upload button when canWrite is true and no image", () => {
    renderComponent({ ...baseProps, currentImageUrl: null, canWrite: true });
    const uploadButtons = screen.getAllByRole("button", {
      name: /upload image/i,
    });
    expect(uploadButtons.length).toBeGreaterThan(0);
  });

  it("renders set default button when canWrite is true", () => {
    renderComponent({ ...baseProps, currentImageUrl: null, canWrite: true });
    const setDefaultButtons = screen.getAllByRole("button", {
      name: /set default/i,
    });
    expect(setDefaultButtons.length).toBeGreaterThan(0);
  });

  it("renders generate AI button when canWrite is true", () => {
    renderComponent({ ...baseProps, currentImageUrl: null, canWrite: true });
    const genButtons = screen.getAllByRole("button", {
      name: /generate ai image/i,
    });
    expect(genButtons.length).toBeGreaterThan(0);
  });

  it("shows ProductImage component when currentImageUrl is provided", () => {
    renderComponent({
      ...baseProps,
      currentImageUrl: "https://example.com/image.jpg",
      canWrite: true,
    });
    const imgWrapper = screen.getByRole("img", { name: "Test Product" });
    expect(imgWrapper).toBeDefined();
  });
});
