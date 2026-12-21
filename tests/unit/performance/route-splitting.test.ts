/*
 * Performance contract guards for route-level loading. Admin data workspaces
 * are not needed by the marketing or POS shell, so their page entry points
 * keep the feature modules in separate lazy chunks.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

function read(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

describe("performance route splitting", () => {
  test("lazy-loads the admin business list workspace", () => {
    const source = read("src/app/[locale]/(admin)/admin/businesses/page.tsx");

    expect(source).toContain('import dynamic from "next/dynamic"');
    expect(source).toContain(
      'import("@/features/admin/components/admin-businesses-page-content")',
    );
  });

  test("lazy-loads the admin business detail workspace", () => {
    const source = read(
      "src/app/[locale]/(admin)/admin/businesses/[businessId]/page.tsx",
    );

    expect(source).toContain('import dynamic from "next/dynamic"');
    expect(source).toContain(
      'import("@/features/admin/components/admin-business-detail-content")',
    );
  });
});
