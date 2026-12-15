"use client";

/*
 * Theme switcher for decision D9. Writes the theme cookie and updates the
 * document class immediately so the change is instant without a reload.
 */
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { type Theme } from "@/lib/theme";

export function ThemeSwitcher() {
  const t = useTranslations("ThemeSwitcher");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function apply(next: Theme) {
    document.cookie = `theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    const isDark =
      next === "dark" ||
      (next === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    setIsDark(isDark);
  }

  function toggle() {
    apply(
      document.documentElement.classList.contains("dark") ? "light" : "dark",
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:bg-accent"
      aria-label={isDark ? t("switchToLight") : t("switchToDark")}
      title={isDark ? t("switchToLight") : t("switchToDark")}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="size-5" />
      ) : (
        <Moon aria-hidden="true" className="size-5" />
      )}
      <span className="sr-only">{t("label")}</span>
    </button>
  );
}
