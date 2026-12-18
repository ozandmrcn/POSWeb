import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

/*
 * Guards for PLAN item 2.6: the marketing pages must keep the brand identity
 * applied (semantic token surfaces, OS not-found chrome, primary brand tile)
 * and the new copy keys must exist in both locales. These are source guards
 * like the other design-token tests; visual behavior is covered by the
 * Playwright marketing-brand spec.
 */
const read = (path: string) => readFileSync(path, "utf8");

describe("marketing brand application (2.6)", () => {
  it("home hero uses the secondary panel, display heading and brand art", () => {
    const home = read("src/app/[locale]/(marketing)/page.tsx");
    expect(home).toContain("bg-secondary");
    expect(home).toContain("rounded-3xl");
    expect(home).toContain("/brand/empty-cup.svg");
    expect(home).toContain("heroImageAlt");
    expect(home).toContain("preload");
    expect(home).toContain("bg-card");
    expect(home).toContain("bg-accent");
    expect(home).toContain("bg-primary");
  });

  it("features, pricing and contact use brand card surfaces", () => {
    for (const path of [
      "src/app/[locale]/(marketing)/features/page.tsx",
      "src/app/[locale]/(marketing)/pricing/page.tsx",
      "src/app/[locale]/(marketing)/contact/page.tsx",
    ]) {
      const src = read(path);
      expect(src, path).toContain("bg-card");
      expect(src, path).toContain("rounded-");
    }
  });

  it("legal pages share the branded draft shell and 404 uses POS OS chrome", () => {
    const shell = read("src/components/legal-draft-page.tsx");
    expect(shell).toContain("border-primary");
    expect(shell).toContain("bg-accent");
    for (const name of ["terms", "privacy", "cookies"]) {
      const src = read(`src/app/[locale]/(marketing)/${name}/page.tsx`);
      expect(src, name).toContain("LegalDraftPage");
    }
    const notFound = read("src/app/[locale]/not-found.tsx");
    expect(notFound).toContain("POS OS");
    expect(notFound).toContain("Blocks");
    expect(notFound).toContain("homeCta");
    expect(notFound).toContain("imageAlt");
  });

  it("header and footer carry the primary brand tile", () => {
    const header = read("src/components/layout/marketing-header.tsx");
    const footer = read("src/components/layout/marketing-footer.tsx");
    expect(header).toContain("bg-primary");
    expect(footer).toContain("bg-primary");
    expect(header).toContain("font-heading");
  });

  it("new brand copy exists in both locales", () => {
    const en = JSON.parse(read("messages/en.json")) as {
      HomePage: Record<string, string>;
      NotFoundPage: Record<string, string>;
    };
    const tr = JSON.parse(read("messages/tr.json")) as {
      HomePage: Record<string, string>;
      NotFoundPage: Record<string, string>;
    };
    for (const messages of [en, tr]) {
      expect(messages.HomePage.heroImageAlt).toBeTruthy();
      expect(messages.NotFoundPage.homeCta).toBeTruthy();
      expect(messages.NotFoundPage.imageAlt).toBeTruthy();
    }
    expect(tr.NotFoundPage.homeCta.length).toBeGreaterThan(
      en.NotFoundPage.homeCta.length,
    );
  });
});
