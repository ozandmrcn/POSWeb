/* Order numbers on a screen everyone in the shop can see. Numbers only. */
"use client";

import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { usePickupScreen } from "../api";

export function PickupScreen({ code }: { code: string }) {
  const t = useTranslations("Pickup");
  const screen = usePickupScreen(code);

  return (
    <main className="min-h-dvh bg-background px-4 py-6 text-foreground">
      <h1 className="sr-only">{t("title")}</h1>
      {screen.isError && <Banner variant="error" title={t("error")} />}
      <div className="grid grid-cols-2 gap-4">
        {(["preparing", "ready"] as const).map((column) => (
          <section
            key={column}
            aria-label={t(column)}
            aria-live="polite"
            className="min-w-0 text-center"
          >
            <h2 className="text-2xl font-semibold break-words sm:text-4xl">
              {t(column)}
            </h2>
            <ul className="mt-4 flex flex-wrap justify-center gap-4">
              {(screen.data?.[column] ?? []).map((number) => (
                <li
                  key={number}
                  className={`text-5xl font-bold tabular-nums sm:text-7xl ${column === "ready" ? "text-primary" : ""}`}
                >
                  {number}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
