/* The preview follows the draft's look and product choices. */
import { describe, expect, it } from "vitest";
import { applyDraft } from "@/features/qr-menus/components/menu-design-editor";

describe("applyDraft", () => {
  it("hides, features and colours items from the draft", () => {
    const item = (id: string) => ({
      id,
      categoryId: null,
      categoryName: null,
      name: id,
      unitPriceKurus: 100,
      vatRatePercent: 10,
      currency: "TRY",
      imageUrl: null,
    });
    const menu = applyDraft(
      { id: "m", name: "Menu", categories: [], items: [item("a"), item("b")] },
      {
        template: "night",
        accent: "teal",
        background: "midnight",
        layout: "cards",
        itemDetails: true,
        items: [
          { productId: "a", hidden: true, featured: false },
          { productId: "b", hidden: false, featured: true },
        ],
      },
      {
        templates: [],
        layouts: ["cards"],
        accents: [{ key: "teal", onLight: "#000000", onDark: "#FFFFFF" }],
        backgrounds: [{ key: "midnight", color: "#141A2A", dark: true }],
      },
      { logoUrl: null, coverUrl: null },
    );
    expect(menu.items.map((entry) => entry.id)).toEqual(["b"]);
    expect(menu.items[0]?.featured).toBe(true);
    expect(menu.design?.accentColor).toBe("#FFFFFF");
  });
});
