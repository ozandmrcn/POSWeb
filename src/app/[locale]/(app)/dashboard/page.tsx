/*
 * App dashboard placeholder (item 1.2 stub). The repeating cards give the
 * page scrollable height so the sticky action bar's stuck position can be
 * verified, and the bar holds a demo primary action at the 48px target.
 * The real dashboard/report surfaces arrive in later phases.
 */
import { getTranslations } from "next-intl/server";
import { StickyActionBar } from "@/components/layout/app-shell";

export default async function DashboardPage() {
  const t = await getTranslations("AppShell");
  const placeholder = await getTranslations("Placeholder");

  return (
    <main className="flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8">
        <header className="min-w-0">
          <h1 className="text-2xl font-semibold break-words">
            {t("nav.dashboard")}
          </h1>
          <p className="mt-2 max-w-prose text-base break-words">
            {placeholder("description")}
          </p>
        </header>
        {Array.from({ length: 4 }, (_, index) => (
          <section
            key={index}
            className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground sm:p-6"
          >
            <p className="max-w-prose text-base break-words">
              {placeholder("demoText")}
            </p>
          </section>
        ))}
      </div>
      <StickyActionBar>
        <button
          type="button"
          className="touch-target-primary inline-flex items-center justify-center rounded-md bg-primary px-4 text-base text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("demoAction")}
        </button>
      </StickyActionBar>
    </main>
  );
}
