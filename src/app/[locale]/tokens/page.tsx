/*
 * Design-token reference page (plan 1.1). It renders every token locked in
 * globals.css -- breakpoints, spacing, type scale, touch targets, radii,
 * colors in light and dark, and viewport/safe-area behavior -- so later
 * items can verify the foundation visually at every mandatory viewport.
 * All copy comes from the DesignTokens messages; the token class names are
 * technical identifiers shown as code, identical in both locales. This is
 * a showcase only: shells (1.2) and components (1.3) are separate items.
 */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { StatusBadge } from "@/components/ui/status-badge";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("DesignTokens");

  return {
    title: t("title"),
    alternates: {
      canonical: `/${locale}/tokens`,
      languages: {
        en: "/en/tokens",
        tr: "/tr/tokens",
        "x-default": "/en/tokens",
      },
    },
  };
}

const BREAKPOINTS = [
  {
    token: "base",
    value: "0",
    indicatorClassName: "inline-flex",
    labelKey: "base",
  },
  {
    token: "sm",
    value: "40rem",
    indicatorClassName: "hidden sm:inline-flex",
    labelKey: "sm",
  },
  {
    token: "md",
    value: "48rem",
    indicatorClassName: "hidden md:inline-flex",
    labelKey: "md",
  },
  {
    token: "lg",
    value: "64rem",
    indicatorClassName: "hidden lg:inline-flex",
    labelKey: "lg",
  },
  {
    token: "xl",
    value: "80rem",
    indicatorClassName: "hidden xl:inline-flex",
    labelKey: "xl",
  },
  {
    token: "2xl",
    value: "96rem",
    indicatorClassName: "hidden 2xl:inline-flex",
    labelKey: "xxl",
  },
] as const;

const SPACING_STEPS = [1, 2, 4, 8, 16] as const;

const TYPE_STEPS = [
  { token: "text-xs", className: "text-xs" },
  { token: "text-sm", className: "text-sm" },
  { token: "text-base", className: "text-base" },
  { token: "text-lg", className: "text-lg" },
  { token: "text-xl", className: "text-xl" },
  { token: "text-2xl", className: "text-2xl" },
  { token: "text-3xl", className: "text-3xl" },
  { token: "text-4xl", className: "text-4xl" },
] as const;

const RADII = [
  { token: "rounded-sm", className: "rounded-sm" },
  { token: "rounded-md", className: "rounded-md" },
  { token: "rounded-lg", className: "rounded-lg" },
  { token: "rounded-xl", className: "rounded-xl" },
  { token: "rounded-2xl", className: "rounded-2xl" },
  { token: "rounded-3xl", className: "rounded-3xl" },
  { token: "rounded-4xl", className: "rounded-4xl" },
] as const;

const COLORS = [
  { token: "background", className: "bg-background" },
  { token: "foreground", className: "bg-foreground" },
  { token: "card", className: "bg-card" },
  { token: "primary", className: "bg-primary" },
  { token: "secondary", className: "bg-secondary" },
  { token: "muted", className: "bg-muted" },
  { token: "accent", className: "bg-accent" },
  { token: "destructive", className: "bg-destructive" },
  { token: "border", className: "bg-border" },
  { token: "sidebar", className: "bg-sidebar" },
] as const;

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground sm:p-6">
      <h2 className="text-xl font-semibold break-words">{title}</h2>
      <p className="mt-1 max-w-prose text-base break-words">{description}</p>
      <div className="mt-4 min-w-0">{children}</div>
    </section>
  );
}

function ColorSwatches() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {COLORS.map((color) => (
        <li key={color.token} className="min-w-0">
          <div
            className={`h-14 rounded-lg border ${color.className}`}
            aria-hidden="true"
          />
          <code className="mt-1 block text-base break-all">{color.token}</code>
        </li>
      ))}
    </ul>
  );
}

export async function DesignTokensContent() {
  const t = await getTranslations("DesignTokens");

  return (
    // min-h-dvh keeps the page correct under mobile browser bars; vh would
    // be hidden behind them on phones.
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8">
      {/* Standalone reference page: it belongs to no surface shell, so it
          hosts its own switcher row instead of inheriting one. */}
      <div className="flex justify-end gap-2">
        <LocaleSwitcher />
        <ThemeSwitcher />
      </div>
      <header className="min-w-0">
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="mt-2 max-w-prose text-base break-words">
          {t("description")}
        </p>
      </header>

      <Section
        title={t("breakpoints.title")}
        description={t("breakpoints.description")}
      >
        <ul className="flex flex-col gap-2">
          {BREAKPOINTS.map((breakpoint) => (
            <li
              key={breakpoint.token}
              className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1"
            >
              <code className="shrink-0 text-base">
                {breakpoint.token} ({breakpoint.value})
              </code>
              <span className="min-w-0 text-base break-words">
                {t(`breakpoints.${breakpoint.labelKey}`)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-base">{t("breakpoints.current")}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {BREAKPOINTS.map((breakpoint) => (
            <li
              key={breakpoint.token}
              className={`${breakpoint.indicatorClassName} min-h-11 items-center rounded-full border bg-background px-3 text-base`}
            >
              {breakpoint.token}
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title={t("spacing.title")}
        description={t("spacing.description")}
      >
        <ul className="flex flex-col gap-3">
          {SPACING_STEPS.map((step) => (
            <li key={step} className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className={`h-4 shrink-0 bg-primary ${
                  step === 1
                    ? "w-1"
                    : step === 2
                      ? "w-2"
                      : step === 4
                        ? "w-4"
                        : step === 8
                          ? "w-8"
                          : "w-16"
                }`}
              />
              <span className="min-w-0 text-base break-words">
                {step}× {t("spacing.unit")}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t("type.title")} description={t("type.description")}>
        <ul className="flex flex-col gap-4">
          {TYPE_STEPS.map((step) => (
            <li key={step.token} className="min-w-0">
              <p className={`${step.className} max-w-prose break-words`}>
                {t("type.sample")}
              </p>
              <code className="text-base">{step.token}</code>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-prose text-base break-words">
          {t("type.note")}
        </p>
      </Section>

      <Section title={t("touch.title")} description={t("touch.description")}>
        <div className="flex flex-wrap items-start gap-2">
          <button
            type="button"
            className="touch-target inline-flex items-center justify-center rounded-md border bg-background px-4 text-base text-foreground"
          >
            {t("touch.target")}
          </button>
          <button
            type="button"
            className="touch-target-primary inline-flex items-center justify-center rounded-md bg-primary px-4 text-base text-primary-foreground"
          >
            {t("touch.primary")}
          </button>
        </div>
      </Section>

      <Section title={t("radii.title")} description={t("radii.description")}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {RADII.map((radius) => (
            <li key={radius.token} className="min-w-0">
              <div
                aria-hidden="true"
                className={`h-16 border bg-accent ${radius.className}`}
              />
              <code className="mt-1 block text-base break-all">
                {radius.token}
              </code>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t("colors.title")} description={t("colors.description")}>
        <h3 className="text-base font-semibold">{t("colors.light")}</h3>
        <div className="mt-2">
          <ColorSwatches />
        </div>
        {/* The .dark ancestor switches every semantic token to its dark
            pair, previewing dark mode without a global theme toggle. */}
        <div className="dark mt-6 rounded-xl border bg-background p-4 text-foreground">
          <h3 className="text-base font-semibold">{t("colors.dark")}</h3>
          <div className="mt-2">
            <ColorSwatches />
          </div>
        </div>
      </Section>

      <Section title={t("brand.title")} description={t("brand.description")}>
        <div className="flex flex-wrap items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-placeholder.svg"
            alt={t("brand.logoAlt")}
            className="h-12 w-auto"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/empty-cup.svg"
            alt={t("brand.emptyAlt")}
            className="h-24 w-auto"
          />
        </div>
        <p className="mt-4 font-display text-2xl">{t("brand.fraunces")}</p>
        <p className="mt-2 text-base">{t("brand.inter")}</p>
        <div className="mt-4 flex gap-2">
          <span className="rounded-[0.75rem] border bg-accent px-3 py-2 text-base">
            {t("brand.radius")}
          </span>
        </div>
        <h3 className="mt-4 text-base font-semibold">{t("brand.status")}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusBadge status="free" />
          <StatusBadge status="occupied" />
          <StatusBadge status="paid" />
          <StatusBadge status="readonly" />
          <StatusBadge status="error" />
        </div>
      </Section>
      <Section
        title={t("viewport.title")}
        description={t("viewport.description")}
      >
        <div className="pb-safe rounded-lg border bg-accent px-4 pt-4 text-accent-foreground">
          <p className="text-base break-words">{t("viewport.safeArea")}</p>
        </div>
        <div className="mt-4 min-w-0">
          <label htmlFor="token-input-demo" className="text-base font-medium">
            {t("viewport.inputLabel")}
          </label>
          <input
            id="token-input-demo"
            type="text"
            placeholder={t("viewport.inputPlaceholder")}
            className="mt-1 min-h-11 w-full min-w-0 rounded-md border bg-background px-3 text-base text-foreground"
          />
          <p className="mt-1 max-w-prose text-base break-words">
            {t("viewport.inputNote")}
          </p>
        </div>
      </Section>
    </main>
  );
}

/** The old public reference URL now points administrators to the protected design workspace. */
export default async function DesignTokensPage() {
  redirect({ href: "/admin/design/tokens", locale: await getLocale() });
}
