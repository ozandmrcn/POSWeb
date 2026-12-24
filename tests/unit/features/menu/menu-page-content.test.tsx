// @vitest-environment jsdom
/*
 * Regression tests for MenuPageContent product creation & image config:
 * - Default VAT rate for new products is 0% (not 10%).
 * - Typing spaces in product name is preserved while editing.
 * - POST /v1/products omits categoryId/stockQuantity/lowStockThreshold when
 *   uncategorized and stock tracking is disabled (prevents 400 Bad Request).
 * - next.config.ts allows external HTTPS R2 image hosts for next/image.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import nextConfig from "../../../../next.config";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { MenuPageContent } from "@/features/menu/components/menu-page-content";
import { server } from "../../api/server";

const scannerMock = vi.hoisted(() => ({ decode: vi.fn() }));

vi.mock("@zxing/browser", () => ({
  BrowserMultiFormatReader: class {
    decodeFromVideoDevice(...args: unknown[]) {
      return scannerMock.decode(...args);
    }
  },
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeAll(() => {
  server.listen();
});

afterEach(async () => {
  server.resetHandlers();
  scannerMock.decode.mockReset();
  vi.unstubAllGlobals();
  await session.signOut();
});

afterAll(() => {
  server.close();
});

describe("next.config image remotePatterns", () => {
  it("allows HTTPS R2 hosts for next/image", () => {
    expect(nextConfig.images?.remotePatterns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ protocol: "https", hostname: "**" }),
      ]),
    );
  });
});

describe("MenuPageContent product creation", () => {
  it("defaults VAT to 0%, preserves spaces in name, and sends clean payload", async () => {
    session.adoptTokens({ accessToken: "tok-1", expiresIn: 900 });

    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.get("http://localhost:3000/v1/auth/me", () =>
        HttpResponse.json({
          userId: "u-1",
          name: "Owner",
          email: "owner@cafe.test",
          businessId: "biz-1",
          businessName: "Cafe Mavi",
          userRole: "OWNER",
          businessStatus: "ACTIVE",
        }),
      ),
      http.get("http://localhost:3000/v1/categories", () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get("http://localhost:3000/v1/products", () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.post("http://localhost:3000/v1/products", async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            id: "prod-new",
            categoryId: null,
            station: null,
            name: capturedBody.name,
            unitPriceKurus: capturedBody.unitPriceKurus,
            vatRatePercent: capturedBody.vatRatePercent ?? 0,
            currency: "TRY",
            isActive: true,
            barcodes: [],
            imageUrl: null,
            trackStock: false,
            stockQuantity: 0,
            lowStockThreshold: null,
          },
          { status: 201 },
        );
      }),
    );

    const queryClient = createQueryClient();
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <QueryClientProvider client={queryClient}>
          <MenuPageContent />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    const addButtons = await screen.findAllByRole("button", {
      name: enMessages.MenuPage.addProduct,
    });
    fireEvent.click(addButtons[0]!);

    const vatSelect = screen.getByLabelText(
      enMessages.MenuPage.vatRateLabel,
    ) as HTMLSelectElement;
    expect(vatSelect.value).toBe("0");

    const nameInput = screen.getByLabelText(
      enMessages.MenuPage.nameLabel,
    ) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Turkish Coffee" } });
    expect(nameInput.value).toBe("Turkish Coffee");

    const priceInput = screen.getByPlaceholderText("0.00") as HTMLInputElement;
    fireEvent.change(priceInput, { target: { value: "95.00" } });

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.MenuPage.save }),
    );

    await waitFor(() => {
      expect(capturedBody).not.toBeNull();
    });
    expect(capturedBody).toEqual({
      name: "Turkish Coffee",
      unitPriceKurus: 9500,
      vatRatePercent: 0,
      currency: "TRY",
      trackStock: false,
    });
    expect(capturedBody).not.toHaveProperty("categoryId");
    expect(capturedBody).not.toHaveProperty("stockQuantity");
    expect(capturedBody).not.toHaveProperty("lowStockThreshold");

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: enMessages.MenuPage.addTitle }),
      ).toBeNull();
    });
  });

  it("localizes the category station value", async () => {
    session.adoptTokens({ accessToken: "tok-1", expiresIn: 900 });

    server.use(
      http.get("http://localhost:3000/v1/auth/me", () =>
        HttpResponse.json({
          userId: "u-1",
          name: "Owner",
          email: "owner@cafe.test",
          businessId: "biz-1",
          businessName: "Cafe Mavi",
          userRole: "OWNER",
          businessStatus: "ACTIVE",
        }),
      ),
      http.get("http://localhost:3000/v1/categories", () =>
        HttpResponse.json({
          data: [
            {
              id: "cat-1",
              name: "Genel",
              station: "NONE",
              isActive: true,
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get("http://localhost:3000/v1/products", () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
    );

    const queryClient = createQueryClient();
    render(
      <NextIntlClientProvider locale="tr" messages={trMessages}>
        <QueryClientProvider client={queryClient}>
          <MenuPageContent />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    expect(await screen.findByText("Yok")).not.toBeNull();
    expect(screen.queryByText("NONE")).toBeNull();
  });

  it("closes the product editor after updating a product", async () => {
    session.adoptTokens({ accessToken: "tok-1", expiresIn: 900 });

    server.use(
      http.get("http://localhost:3000/v1/auth/me", () =>
        HttpResponse.json({
          userId: "u-1",
          name: "Owner",
          email: "owner@cafe.test",
          businessId: "biz-1",
          businessName: "Cafe Mavi",
          userRole: "OWNER",
          businessStatus: "ACTIVE",
        }),
      ),
      http.get("http://localhost:3000/v1/categories", () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get("http://localhost:3000/v1/products", () =>
        HttpResponse.json({
          data: [
            {
              id: "prod-1",
              categoryId: null,
              station: null,
              name: "Turkish Coffee",
              unitPriceKurus: 9500,
              vatRatePercent: 0,
              currency: "TRY",
              isActive: true,
              barcodes: [],
              imageUrl: null,
              trackStock: false,
              stockQuantity: 0,
              lowStockThreshold: null,
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.patch("http://localhost:3000/v1/products/prod-1", () =>
        HttpResponse.json({
          id: "prod-1",
          categoryId: null,
          station: null,
          name: "Turkish Coffee Updated",
          unitPriceKurus: 10000,
          vatRatePercent: 0,
          currency: "TRY",
          isActive: true,
          barcodes: [],
          imageUrl: null,
          trackStock: false,
          stockQuantity: 0,
          lowStockThreshold: null,
        }),
      ),
    );

    const queryClient = createQueryClient();
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <QueryClientProvider client={queryClient}>
          <MenuPageContent />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: enMessages.MenuPage.editProduct.replace(
          "{name}",
          "Turkish Coffee",
        ),
      }),
    );
    fireEvent.change(screen.getByLabelText(enMessages.MenuPage.nameLabel), {
      target: { value: "Turkish Coffee Updated" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enMessages.MenuPage.save }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", {
          name: enMessages.MenuPage.editTitle,
        }),
      ).toBeNull();
    });
    expect(
      screen.queryByRole("heading", { name: enMessages.MenuPage.addTitle }),
    ).toBeNull();
  });

  it("shows attached barcodes and a low-stock badge in the product row", async () => {
    session.adoptTokens({ accessToken: "tok-1", expiresIn: 900 });

    server.use(
      http.get("http://localhost:3000/v1/auth/me", () =>
        HttpResponse.json({
          userId: "u-1",
          name: "Owner",
          email: "owner@cafe.test",
          businessId: "biz-1",
          businessName: "Cafe Mavi",
          userRole: "OWNER",
          businessStatus: "ACTIVE",
        }),
      ),
      http.get("http://localhost:3000/v1/categories", () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get("http://localhost:3000/v1/products", () =>
        HttpResponse.json({
          data: [
            {
              id: "prod-1",
              categoryId: null,
              station: null,
              name: "Latte",
              unitPriceKurus: 9500,
              vatRatePercent: 10,
              currency: "TRY",
              isActive: true,
              barcodes: ["8690123456789", "LATTE-01"],
              imageUrl: null,
              trackStock: true,
              stockQuantity: 2,
              lowStockThreshold: 5,
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
    );

    const queryClient = createQueryClient();
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <QueryClientProvider client={queryClient}>
          <MenuPageContent />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    expect(await screen.findByText("8690123456789")).not.toBeNull();
    expect(screen.getByText("LATTE-01")).not.toBeNull();
    expect(screen.getByText(/2 · Low stock/)).not.toBeNull();
  });

  it("fills the barcode field from the camera and keeps the editor open", async () => {
    session.adoptTokens({ accessToken: "tok-1", expiresIn: 900 });

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
    // jsdom has no MediaStream; the scanner checks for it when it stops.
    vi.stubGlobal(
      "MediaStream",
      class {
        getTracks() {
          return [];
        }
      },
    );
    scannerMock.decode.mockResolvedValue({ stop: vi.fn() });
    const attached: unknown[] = [];
    server.use(
      http.put(
        "http://localhost:3000/v1/products/prod-1/barcodes/:code",
        ({ params }) => {
          attached.push(params.code);
          return HttpResponse.json({}, { status: 400 });
        },
      ),
      http.get("http://localhost:3000/v1/auth/me", () =>
        HttpResponse.json({
          userId: "u-1",
          name: "Owner",
          email: "owner@cafe.test",
          businessId: "biz-1",
          businessName: "Cafe Mavi",
          userRole: "OWNER",
          businessStatus: "ACTIVE",
        }),
      ),
      http.get("http://localhost:3000/v1/categories", () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get("http://localhost:3000/v1/products", () =>
        HttpResponse.json({
          data: [
            {
              id: "prod-1",
              categoryId: null,
              station: null,
              name: "Latte",
              unitPriceKurus: 9500,
              vatRatePercent: 10,
              currency: "TRY",
              isActive: true,
              barcodes: ["8690123456789", "LATTE-01"],
              imageUrl: null,
              trackStock: true,
              stockQuantity: 2,
              lowStockThreshold: 5,
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
    );

    const queryClient = createQueryClient();
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <QueryClientProvider client={queryClient}>
          <MenuPageContent />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    await screen.findByText("Latte");
    fireEvent.click(
      screen.getAllByRole("button", {
        name: enMessages.MenuPage.editProduct,
      })[0]!,
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: enMessages.MenuPage.scanBarcode,
      }),
    );
    await waitFor(() => expect(scannerMock.decode).toHaveBeenCalled());
    const onFrame = scannerMock.decode.mock.calls[0]![2] as (
      result: { getText: () => string } | undefined,
    ) => void;
    act(() => onFrame({ getText: () => "https://cafe.test/a" }));

    // The scanner closes, the editor stays and nothing is linked yet.
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", {
          name: enMessages.BillsPage.cameraTitle,
        }),
      ).toBeNull(),
    );
    // Any QR text must reach the backend as one path segment.
    const field = screen.getByLabelText<HTMLInputElement>(
      enMessages.MenuPage.barcodePlaceholder,
    );
    expect(field.value).toBe("https://cafe.test/a");
    expect(attached).toEqual([]);

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.MenuPage.addBarcode }),
    );
    await waitFor(() => expect(attached).toEqual(["https://cafe.test/a"]));
  });
});
