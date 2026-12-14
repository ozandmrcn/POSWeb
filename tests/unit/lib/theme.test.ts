import { describe, it, expect } from "vitest";
import { parseTheme, themeCookieString, THEME_COOKIE } from "@/lib/theme";

describe("theme helpers", () => {
  it("defaults to dark", () => {
    expect(parseTheme(undefined)).toBe("dark");
    expect(parseTheme("garbage")).toBe("dark");
  });
  it("keeps valid values", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("system")).toBe("system");
  });
  it("builds the cookie string", () => {
    expect(themeCookieString("dark")).toContain(`${THEME_COOKIE}=dark`);
    expect(themeCookieString("dark")).toContain("SameSite=Lax");
  });
});
