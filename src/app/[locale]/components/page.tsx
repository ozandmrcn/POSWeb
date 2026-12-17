/*
 * Core-components reference page (plan 1.3). Renders every shared component
 * from the item list with localized copy: button variants, input/textarea,
 * select, the RHF/zod form field, dialog and drawer, toast, banners,
 * skeleton, empty state, the card-list-to-table responsive table, money
 * display, the language switcher and product images with placeholders.
 * Interactive demos live in ./showcase; this page stays a server component.
 * Later feature items reuse these components instead of rebuilding them.
 */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Armchair, Save } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { ResponsiveTable } from "@/components/responsive-table";
import { Money } from "@/components/money";
import { ProductImage } from "@/components/product-image";
import {
  DialogDemo,
  DrawerDemo,
  FormDemo,
  SelectDemo,
  ToastDemo,
} from "./showcase";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("ComponentsPage");

  return {
    title: t("title"),
    alternates: {
      canonical: `/${locale}/components`,
      languages: {
        en: "/en/components",
        tr: "/tr/components",
        "x-default": "/en/components",
      },
    },
  };
}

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

const SAMPLE_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='#e7e5e4'/><circle cx='200' cy='125' r='60' fill='#a8a29e'/><rect x='120' y='210' width='160' height='18' rx='9' fill='#78716c'/></svg>",
)}`;

export async function ComponentsContent() {
  const locale = await getLocale();
  const t = await getTranslations("ComponentsPage");
  const currency = "TRY";

  const billRows = [
    { number: 1, totalKurus: 125050, occupied: true },
    { number: 2, totalKurus: 0, occupied: false },
    { number: 3, totalKurus: 9875, occupied: true },
  ];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8">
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

      <Section title={t("switcher.title")} description={t("description")}>
        <LocaleSwitcher />
      </Section>

      <Section title={t("button.title")} description={t("button.description")}>
        <div className="flex flex-wrap items-start gap-2">
          <Button type="button">{t("button.default")}</Button>
          <Button type="button" variant="secondary">
            {t("button.secondary")}
          </Button>
          <Button type="button" variant="outline">
            {t("button.outline")}
          </Button>
          <Button type="button" variant="ghost">
            {t("button.ghost")}
          </Button>
          <Button type="button" variant="destructive">
            {t("button.destructive")}
          </Button>
          <Button type="button" variant="link">
            {t("button.link")}
          </Button>
          <Button type="button" size="lg">
            {t("button.large")}
          </Button>
          <Button
            type="button"
            size="icon-lg"
            aria-label={t("button.iconLabel")}
          >
            <Save aria-hidden="true" />
          </Button>
        </div>
      </Section>

      <Section title={t("input.title")} description={t("input.description")}>
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor="showcase-input" className="text-base font-medium">
              {t("input.label")}
            </label>
            <Input
              id="showcase-input"
              placeholder={t("input.placeholder")}
              aria-describedby="showcase-input-helper"
            />
            <p
              id="showcase-input-helper"
              className="text-sm text-muted-foreground"
            >
              {t("input.helper")}
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <label
              htmlFor="showcase-textarea"
              className="text-base font-medium"
            >
              {t("input.noteLabel")}
            </label>
            <Textarea
              id="showcase-textarea"
              placeholder={t("input.notePlaceholder")}
              rows={3}
            />
          </div>
        </div>
      </Section>

      <Section title={t("select.title")} description={t("select.description")}>
        <SelectDemo />
      </Section>

      <Section title={t("form.title")} description={t("form.description")}>
        <FormDemo />
      </Section>

      <Section title={t("dialog.title")} description={t("dialog.description")}>
        <DialogDemo />
      </Section>

      <Section title={t("drawer.title")} description={t("drawer.description")}>
        <DrawerDemo />
      </Section>

      <Section title={t("toast.title")} description={t("toast.description")}>
        <ToastDemo />
      </Section>

      <Section title={t("banner.title")} description={t("banner.description")}>
        <div className="flex min-w-0 flex-col gap-3">
          <Banner
            variant="info"
            title={t("banner.info.title")}
            description={t("banner.info.text")}
            dismissible
            closeLabel={t("banner.close")}
          />
          <Banner
            variant="success"
            title={t("banner.success.title")}
            description={t("banner.success.text")}
          />
          <Banner
            variant="warning"
            title={t("banner.warning.title")}
            description={t("banner.warning.text")}
          />
          <Banner
            variant="error"
            title={t("banner.error.title")}
            description={t("banner.error.text")}
          />
        </div>
      </Section>

      <Section
        title={t("skeleton.title")}
        description={t("skeleton.description")}
      >
        <div aria-hidden="true" className="flex flex-col gap-3">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
        <span className="sr-only" role="status">
          {t("skeleton.loading")}
        </span>
      </Section>

      <Section title={t("empty.title")} description={t("empty.description")}>
        <EmptyState
          icon={Armchair}
          title={t("empty.heading")}
          description={t("empty.text")}
        >
          <Button type="button" variant="outline">
            {t("empty.action")}
          </Button>
        </EmptyState>
      </Section>

      <Section title={t("list.title")} description={t("list.description")}>
        <ResponsiveTable
          rows={billRows}
          rowKey={(row) => String(row.number)}
          caption={t("list.caption")}
          columns={[
            {
              id: "name",
              header: t("list.name"),
              cell: (row) => t("list.tableName", { number: row.number }),
            },
            {
              id: "total",
              header: t("list.total"),
              numeric: true,
              cell: (row) => (
                <Money
                  amountKurus={row.totalKurus}
                  currency={currency}
                  locale={locale}
                />
              ),
            },
            {
              id: "status",
              header: t("list.status"),
              cell: (row) => (
                <span
                  className={
                    row.occupied
                      ? "inline-flex rounded-full bg-destructive/10 px-2.5 py-1 text-sm font-medium text-destructive"
                      : "inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-sm font-medium text-primary"
                  }
                >
                  {row.occupied ? t("list.occupied") : t("list.free")}
                </span>
              ),
            },
          ]}
        />
      </Section>

      <Section title={t("money.title")} description={t("money.description")}>
        <dl className="flex flex-col gap-2">
          <div className="flex min-w-0 items-baseline justify-between gap-3">
            <dt className="text-base">{t("money.zeroLabel")}</dt>
            <dd className="min-w-0">
              <Money amountKurus={0} currency={currency} locale={locale} />
            </dd>
          </div>
          <div className="flex min-w-0 items-baseline justify-between gap-3">
            <dt className="text-base">{t("money.sampleLabel")}</dt>
            <dd className="min-w-0">
              <Money amountKurus={125050} currency={currency} locale={locale} />
            </dd>
          </div>
          <div className="flex min-w-0 items-baseline justify-between gap-3">
            <dt className="text-base">{t("money.negativeLabel")}</dt>
            <dd className="min-w-0">
              <Money amountKurus={-500} currency={currency} locale={locale} />
            </dd>
          </div>
        </dl>
      </Section>

      <Section title={t("image.title")} description={t("image.description")}>
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <ProductImage src={null} alt={t("image.placeholderAlt")} />
          <ProductImage src={SAMPLE_IMAGE} alt={t("image.sampleAlt")} />
        </div>
      </Section>
      <Section title={t("status.title")} description={t("status.description")}>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="free" />
          <StatusBadge status="occupied" />
          <StatusBadge status="paid" />
          <StatusBadge status="readonly" />
          <StatusBadge status="error" />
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
      </Section>
    </main>
  );
}

/** The old public reference URL now points administrators to the protected design workspace. */
export default async function ComponentsPage() {
  redirect({ href: "/admin/design/components", locale: await getLocale() });
}
