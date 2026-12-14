"use client";

/*
 * Theme switcher for decision D9. Writes the theme cookie and updates the
 * document class immediately so the change is instant without a reload.
 */
import { useTranslations } from "next-intl";
import { type Theme } from "@/lib/theme";

export function ThemeSwitcher() {
  const t = useTranslations("ThemeSwitcher");

  function apply(next: Theme) {
    // eslint-disable-next-line react-hooks/immutability
    document.cookie = `theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    const isDark =
      next === "dark" ||
      (next === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", isDark);
    // eslint-disable-next-line react-hooks/immutability
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  }

  return (
    <nav aria-label={t("label")} className="flex gap-2">
      {(["dark", "light", "system"] as Theme[]).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => apply(value)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border px-3 py-2 text-base"
          aria-label={t(value)}
        >
          {t(value)}
        </button>
      ))}
    </nav>
  );
}
