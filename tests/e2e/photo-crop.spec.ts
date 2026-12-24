/*
 * Photo crop in a real browser: decoding, dragging and the exported pixels.
 * The photo is red on the left and blue on the right, so the uploaded file
 * proves which part was kept. Product and profile routes are mocked per page.
 */
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const TEXT = {
  en: {
    editProduct: /Edit product/,
    upload: "Choose an image file to upload",
    title: "Adjust photo",
    save: "Save",
    edit: "Edit",
    delete: "Delete photo",
    avatar: "Upload avatar",
  },
  tr: {
    editProduct: /Ürünü düzenle/,
    upload: "Yüklenecek resim dosyasını seçin",
    title: "Fotoğrafı ayarla",
    save: "Kaydet",
    edit: "Düzenle",
    delete: "Fotoğrafı sil",
    avatar: "Avatar yükle",
  },
};
const STORED = "https://images.example.test/stored.png";

/** A 1600x600 PNG: left half red, right half blue. */
async function twoColorPhoto(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 600;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "rgb(255,0,0)";
    context.fillRect(0, 0, 800, 600);
    context.fillStyle = "rgb(0,0,255)";
    context.fillRect(800, 0, 800, 600);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return Buffer.from(base64, "base64");
}

/** Collects uploads and serves the stored photo. */
async function mockPhotoRoutes(page: Page, photo: Buffer) {
  const uploads: Buffer[] = [];
  let imageUrl: string | null = null;
  const product = () => ({
    id: "prod-e2e",
    name: "Espresso",
    unitPriceKurus: 2500,
    currency: "TRY",
    vatRatePercent: 10,
    trackStock: false,
    stockQuantity: 0,
    lowStockThreshold: null,
    isActive: true,
    categoryId: null,
    barcodes: [],
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-01-01T09:00:00.000Z",
    imageUrl,
  });
  const profile = () => ({
    userId: "user-e2e",
    name: "Owner",
    email: "realtime@demo.cafe",
    avatarUrl: imageUrl,
    defaultAvatarId: null,
  });
  await page.route("**/_next/image?*", (route) =>
    route.fulfill({ contentType: "image/png", body: photo }),
  );
  await page.route(/\/v1\/products(\?|$)/, (route) =>
    route.request().method() === "GET"
      ? route.fulfill({
          json: { data: [product()], meta: { nextCursor: null } },
        })
      : route.fallback(),
  );
  await page.route(/\/v1\/profile-avatars/, (route) =>
    route.fulfill({ json: { data: [] } }),
  );
  await page.route(/\/v1\/owner\/profile(\?|$)/, (route) =>
    route.fulfill({ json: profile() }),
  );
  await page.route(
    /\/v1\/(products\/prod-e2e\/image|owner\/profile\/avatar)$/,
    async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      const body = route.request().postDataBuffer()!;
      // The JPEG starts at its SOI marker inside the multipart body.
      uploads.push(body.subarray(body.indexOf(Buffer.from([0xff, 0xd8]))));
      imageUrl = STORED;
      await route.fulfill({
        json: route.request().url().includes("avatar") ? profile() : product(),
      });
    },
  );
  return uploads;
}

/** Size and the colors near the left and right edge of an uploaded JPEG. */
async function inspect(page: Page, jpeg: Buffer) {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const color = (x: number) => {
      const [red, , blue] = context.getImageData(x, 10, 1, 1).data;
      return red > blue ? "red" : "blue";
    };
    return {
      width: canvas.width,
      height: canvas.height,
      left: color(5),
      right: color(canvas.width - 5),
    };
  }, jpeg.toString("base64"));
}

async function dragPhoto(page: Page, distance: number) {
  const box = (await page.getByTestId("crop-stage").boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + distance, y, { steps: 5 });
  await page.mouse.up();
}

for (const locale of ["en", "tr"] as const) {
  const text = TEXT[locale];

  test(`${locale} product photo is cropped, reviewed and cropped again`, async ({
    page,
  }) => {
    await signIn(page);
    const photo = await twoColorPhoto(page);
    const uploads = await mockPhotoRoutes(page, photo);
    await page.goto(`/${locale}/menu`);
    await page.getByRole("button", { name: text.editProduct }).first().click();
    await page
      .getByLabel(text.upload)
      .setInputFiles({ name: "p.png", mimeType: "image/png", buffer: photo });

    const dialog = page.getByRole("dialog", { name: text.title });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("crop-preview")).toHaveCount(3);
    const frame = (await page.getByTestId("crop-frame").boundingBox())!;
    expect(frame.width / frame.height).toBeCloseTo(4 / 3, 1);
    // The save button is reachable without scrolling.
    await expect(
      dialog.getByRole("button", { name: text.save, exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalOverflow(page);

    await dragPhoto(page, 600);
    expect(uploads).toHaveLength(0);
    await dialog.getByRole("button", { name: text.save, exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(uploads).toHaveLength(1);
    expect(await inspect(page, uploads[0])).toEqual({
      width: 800,
      height: 600,
      left: "red",
      right: "red",
    });

    // All photo actions fit into the editor on the narrowest phone.
    const remove = page.getByRole("button", { name: text.delete });
    await remove.scrollIntoViewIfNeeded();
    await expect(remove).toBeInViewport({ ratio: 1 });

    // The stored photo opens again without choosing a file.
    await page
      .getByRole("button", { name: text.edit, exact: true })
      .last()
      .click();
    await expect(dialog).toBeVisible();
    await dragPhoto(page, -600);
    await dialog.getByRole("button", { name: text.save, exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(await inspect(page, uploads[1])).toMatchObject({
      left: "blue",
      right: "blue",
    });
  });

  test(`${locale} avatar is saved as a square`, async ({ page }) => {
    await signIn(page);
    const photo = await twoColorPhoto(page);
    const uploads = await mockPhotoRoutes(page, photo);
    await page.goto(`/${locale}/profile`);
    await page
      .getByLabel(text.avatar)
      .setInputFiles({ name: "p.png", mimeType: "image/png", buffer: photo });
    const dialog = page.getByRole("dialog", { name: text.title });
    await expect(dialog).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expect(uploads).toHaveLength(0);
    await dialog.getByRole("button", { name: text.save, exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(await inspect(page, uploads[0])).toEqual({
      width: 512,
      height: 512,
      left: "red",
      right: "blue",
    });
    await expect(
      page.getByRole("button", { name: text.edit, exact: true }),
    ).toBeVisible();
  });
}
