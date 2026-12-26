/* Source-level guards for the optional Stock and QR menu application surfaces. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const stock = readFileSync(
  resolve(
    process.cwd(),
    "src/features/stock/components/stock-page-content.tsx",
  ),
  "utf8",
);
const qrMenus = readFileSync(
  resolve(
    process.cwd(),
    "src/features/qr-menus/components/qr-menus-page-content.tsx",
  ),
  "utf8",
);
const qrMenusRoute = readFileSync(
  resolve(process.cwd(), "src/app/[locale]/(app)/qr-menus/page.tsx"),
  "utf8",
);

describe("optional POS applications", () => {
  it("keeps stock states connected to backend hooks", () => {
    expect(stock).toContain("useGetLowStock");
    expect(stock).toContain("useListStockMovements");
    expect(stock).toContain("featureDisabledTitle");
    expect(stock).toContain("EmptyState");
    expect(stock).toContain("readOnlyTitle");
  });

  it("keeps QR menu states connected to the backend list hook", () => {
    expect(qrMenus).toContain("useListQrMenus");
    expect(qrMenus).toContain("featureDisabledTitle");
    expect(qrMenus).toContain("EmptyState");
    expect(qrMenus).toContain("readOnlyTitle");
    expect(qrMenus).toContain("menuPath");
    expect(qrMenus).toContain('me.data?.userRole === "OWNER"');
    expect(qrMenus).toContain('mayUser(me.data, "QR_MENUS_WRITE")');
    expect(qrMenus).toContain("showToCustomer");
    expect(qrMenus).toContain("regenerateMenu");
    expect(qrMenus).toContain(
      "await deleteMenu.mutateAsync({ qrMenuId: menu.id })",
    );
  });

  it("opts the client-driven QR menu route out of instant navigation validation", () => {
    expect(qrMenusRoute).toContain("export const instant = false");
  });
});
