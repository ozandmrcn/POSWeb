// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from "vitest";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";

describe("copyTextToClipboard", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("blocked")) },
    });
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: vi.fn().mockReturnValue(true),
    });
  });

  test("falls back when Clipboard API is blocked", async () => {
    await copyTextToClipboard("http://localhost:3001/tr/qr-menu/demo");

    expect(document.execCommand).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
  });

  test("reports failure when the browser rejects both copy paths", async () => {
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: vi.fn().mockReturnValue(false),
    });

    await expect(copyTextToClipboard("menu-link")).rejects.toThrow(
      "Clipboard copy failed",
    );
  });
});
