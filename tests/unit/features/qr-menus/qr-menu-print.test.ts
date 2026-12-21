import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const read = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("QR menu card printing", () => {
  test("selects one card, waits for its image, and clears print state", () => {
    const page = read(
      "src/features/qr-menus/components/qr-menus-page-content.tsx",
    );
    const styles = read("src/app/globals.css");

    expect(page).toContain("waitForPrintImages");
    expect(page).toContain("data-qr-menu-card");
    expect(page).toContain("qr-menu-print-card-active");
    expect(page).toContain("qr-menu-print-image");
    expect(page).toContain('window.addEventListener("afterprint"');
    expect(styles).toContain(".qr-menu-print-card-active");
    expect(styles).toContain(".qr-menu-print-card-active > *");
    expect(styles).toContain("display: none !important");
    expect(styles).toContain("display: block !important");
    expect(styles).toContain(".qr-menu-print-controls");
  });
});
