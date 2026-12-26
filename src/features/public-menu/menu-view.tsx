/*
 * A menu as a guest sees it on a phone held upright, drawn from the server's
 * design (template colours, layout, logo, cover, details). Also used by the
 * design editor's preview, which passes `onPick` to edit by tapping.
 * Colours are data from the backend, so they are applied as inline styles.
 */
"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import type { PublicMenu, PublicMenuItem } from "./types";

export type MenuPick = { kind: "header" } | { kind: "item"; productId: string };

const PLAIN = {
  accentColor: "",
  backgroundColor: "",
  logoUrl: null,
  coverUrl: null,
  layout: "list" as const,
  itemDetails: false,
};

function isDark(color: string): boolean {
  const hex = /^#?([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

export function MenuView({
  menu,
  headerExtra,
  onPick,
  embedded = false,
  itemAction,
}: {
  menu: PublicMenu;
  /** Language and theme switches on the public page. */
  headerExtra?: ReactNode;
  onPick?: (pick: MenuPick) => void;
  /** Inside the editor's phone frame: no viewport height, no sticky bar. */
  embedded?: boolean;
  /** Ordering controls under each item. */
  itemAction?: (item: PublicMenuItem) => ReactNode;
}) {
  const t = useTranslations("PublicQrMenuPage");
  const locale = useLocale();
  const design = menu.design ?? PLAIN;
  const custom = Boolean(menu.design);
  const style: CSSProperties | undefined = custom
    ? ({
        "--menu-accent": design.accentColor,
        backgroundColor: design.backgroundColor,
        color: isDark(design.backgroundColor) ? "#F5F5F5" : "#1C1C1C",
      } as CSSProperties)
    : undefined;
  const names = new Map(menu.categories.map((c) => [c.id, c.name]));
  const grouped = new Map<string, PublicMenuItem[]>();
  for (const item of menu.items) {
    const key = item.categoryId ?? "uncategorized";
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }
  const entries = [...grouped.entries()];
  const featured = menu.items.filter((item) => item.featured);
  const accent = custom ? { color: "var(--menu-accent)" } : undefined;
  const Shell = embedded ? "div" : "main";

  const itemView = (item: PublicMenuItem, key: string) => (
    <Item
      key={key}
      item={item}
      layout={design.layout}
      details={design.itemDetails}
      accent={accent}
      locale={locale}
      onPick={onPick}
      action={itemAction?.(item)}
    />
  );
  const listClass =
    design.layout === "grid" ? "grid grid-cols-2 gap-3" : "grid gap-3";

  return (
    <Shell
      className={
        embedded
          ? "min-h-full bg-background text-foreground"
          : "min-h-dvh bg-background pt-cutout px-cutout text-foreground"
      }
      style={style}
      data-menu-layout={design.layout}
    >
      <div className="mx-auto w-full max-w-md px-4 pt-4 pb-10 sm:max-w-2xl sm:px-6">
        <header className="relative overflow-hidden rounded-[2rem] border border-current/15">
          {design.coverUrl && (
            <Image
              src={design.coverUrl}
              alt=""
              width={672}
              height={252}
              unoptimized
              className="aspect-[8/3] w-full object-cover"
            />
          )}
          <div className="flex min-w-0 flex-col gap-2 p-5">
            <div className="flex items-center justify-between gap-2">
              {design.logoUrl ? (
                <Image
                  src={design.logoUrl}
                  alt=""
                  width={64}
                  height={64}
                  unoptimized
                  className="size-16 rounded-2xl bg-white object-contain p-1"
                />
              ) : (
                <span />
              )}
              {headerExtra}
            </div>
            {menu.business?.name && (
              <p className="text-sm font-semibold" style={accent}>
                {menu.business.name}
              </p>
            )}
            <h1 className="text-3xl font-semibold tracking-tight break-words sm:text-4xl">
              {menu.name}
            </h1>
            <p className="text-sm opacity-75">
              {t("itemCount", { count: menu.items.length })}
            </p>
            {menu.business?.address && (
              <p className="text-sm break-words opacity-75">
                {[
                  menu.business.address,
                  menu.business.district,
                  menu.business.city,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
            {menu.business?.phone && !embedded && (
              <a
                href={`tel:${menu.business.phone}`}
                className="inline-flex min-h-11 items-center text-base font-medium underline underline-offset-4"
              >
                {menu.business.phone}
              </a>
            )}
            {onPick && (
              <button
                type="button"
                className="min-h-11 rounded-xl border border-dashed border-current/40 text-sm font-medium"
                onClick={() => onPick({ kind: "header" })}
              >
                {t("editHeader")}
              </button>
            )}
          </div>
        </header>

        {entries.length > 1 && (
          <nav
            aria-label={t("categoryNavigation")}
            className={`-mx-4 mt-4 overflow-x-auto px-4 py-2 sm:-mx-6 sm:px-6 ${embedded ? "" : "sticky top-cutout z-10 backdrop-blur"}`}
            style={
              custom ? { backgroundColor: design.backgroundColor } : undefined
            }
          >
            <div className="flex w-max gap-2">
              {entries.map(([id]) => (
                <a
                  key={id}
                  href={`#category-${id}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-current/20 px-4 text-sm font-medium"
                >
                  {names.get(id) ?? t("uncategorized")}
                </a>
              ))}
            </div>
          </nav>
        )}

        {featured.length > 0 && (
          <section aria-label={t("featured")} className="mt-5">
            <h2 className="mb-3 px-1 text-2xl font-semibold" style={accent}>
              {t("featured")}
            </h2>
            <div className={listClass}>
              {featured.map((item) => itemView(item, `featured-${item.id}`))}
            </div>
          </section>
        )}

        <div className="mt-5 space-y-8">
          {entries.map(([id, items]) => (
            <section key={id} aria-labelledby={`category-${id}`}>
              <h2
                id={`category-${id}`}
                className="mb-3 scroll-mt-20 px-1 text-2xl font-semibold"
                style={accent}
              >
                {names.get(id) ?? t("uncategorized")}
              </h2>
              <div className={listClass}>
                {items.map((item) => itemView(item, item.id))}
              </div>
            </section>
          ))}
        </div>

        {menu.items.length === 0 && (
          <p className="mt-8 rounded-3xl border border-dashed p-6 text-center">
            {t("empty")}
          </p>
        )}
        <footer className="mt-10 border-t border-current/15 pt-5 text-center text-sm opacity-75">
          {t("footer")}
        </footer>
      </div>
    </Shell>
  );
}

function Item({
  item,
  layout,
  details,
  accent,
  locale,
  onPick,
  action,
}: {
  action?: ReactNode;
  item: PublicMenuItem;
  layout: string;
  details: boolean;
  accent: CSSProperties | undefined;
  locale: string;
  onPick?: (pick: MenuPick) => void;
}) {
  const t = useTranslations("PublicQrMenuPage");
  const tDetails = useTranslations("ProductDetails");
  const stacked = layout !== "list";
  const price = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: item.currency,
  }).format(item.unitPriceKurus / 100);
  const imageClass = stacked
    ? "aspect-[4/3] w-full rounded-2xl object-cover"
    : "size-20 shrink-0 rounded-2xl object-cover sm:size-28";

  return (
    <article
      className={`flex min-w-0 gap-3 rounded-3xl border border-current/15 p-3 ${stacked ? "flex-col" : "items-center"} ${item.soldOut ? "opacity-60" : ""}`}
    >
      {item.imageUrl ? (
        <Image
          src={item.imageUrl}
          alt=""
          width={320}
          height={240}
          unoptimized
          className={imageClass}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`grid place-items-center bg-current/10 text-3xl ${imageClass}`}
        >
          🍽️
        </div>
      )}
      <div className="min-w-0 flex-1">
        <h3 className="text-lg leading-tight font-semibold break-words">
          {item.name}
        </h3>
        {(item.badges?.length || item.soldOut) && (
          <p className="mt-1 flex flex-wrap gap-1 text-xs font-semibold">
            {item.soldOut && (
              <span className="rounded-full border border-current/40 px-2 py-0.5">
                {t("soldOut")}
              </span>
            )}
            {item.badges?.map((badge) => (
              <span
                key={badge}
                className="rounded-full border border-current/25 px-2 py-0.5"
              >
                {tDetails(`badges.${badge}`)}
              </span>
            ))}
          </p>
        )}
        {item.description && (
          <p className="mt-1 text-sm break-words whitespace-pre-line opacity-80">
            {item.description}
          </p>
        )}
        {details && (item.ingredients || item.allergens?.length) && (
          <details className="mt-1 text-sm">
            <summary className="min-h-11 cursor-pointer py-2.5 font-medium">
              {t("details")}
            </summary>
            {item.ingredients && (
              <p className="break-words whitespace-pre-line">
                {item.ingredients}
              </p>
            )}
            {Boolean(item.allergens?.length) && (
              <p className="mt-1">
                {t("allergens")}:{" "}
                {item.allergens
                  ?.map((allergen) => tDetails(`allergens.${allergen}`))
                  .join(", ")}
              </p>
            )}
          </details>
        )}
        <p className="mt-1 text-lg font-bold" style={accent}>
          {price}
        </p>
        {action}
        {onPick && (
          <button
            type="button"
            className="mt-2 min-h-11 w-full rounded-xl border border-dashed border-current/40 text-sm font-medium"
            onClick={() => onPick({ kind: "item", productId: item.id })}
          >
            {t("editItem", { name: item.name })}
          </button>
        )}
      </div>
    </article>
  );
}
