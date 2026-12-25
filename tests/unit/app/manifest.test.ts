/*
 * Web manifest shape (Web PLAN 28.1): stable id, standalone display with a
 * display override, unlocked orientation, explicit any/maskable icon purposes,
 * and install shortcuts. Guards against a regression that would make Brave or
 * Chrome refuse to offer install.
 */
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("manifest", () => {
  const manifest_ = manifest();

  it("is installable with a stable id and standalone display", () => {
    expect(manifest_.id).toBe("/");
    expect(manifest_.start_url).toBe("/");
    expect(manifest_.display).toBe("standalone");
    expect(manifest_.display_override).toContain("standalone");
    expect(manifest_.scope).toBe("/");
  });

  it("does not lock orientation", () => {
    expect(manifest_.orientation).toBe("any");
  });

  it("declares any and maskable icons explicitly", () => {
    const icons = manifest_.icons ?? [];
    const anyIcon = icons.find(
      (icon) => icon.sizes === "192x192" && icon.purpose === "any",
    );
    const maskable = icons.find(
      (icon) => icon.sizes === "512x512" && icon.purpose === "maskable",
    );
    expect(anyIcon?.src).toBe("/icon-192.png");
    expect(maskable?.src).toBe("/icon-maskable-512.png");
  });

  it("ships shortcuts for the primary workspaces", () => {
    const urls = (manifest_.shortcuts ?? []).map((shortcut) => shortcut.url);
    expect(urls).toEqual(
      expect.arrayContaining(["/tables", "/orders", "/reports"]),
    );
  });
});
