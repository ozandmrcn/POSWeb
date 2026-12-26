/*
 * The menu directory: search listed menus by name, business and city.
 * Rendered on the server with a plain GET form, so it works for search
 * engines and without scripts.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Banner } from "@/components/banner";
import { searchMenus } from "@/features/public-menu/server";
import { Link } from "@/i18n/navigation";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "MenuDirectory" });
  return {
    title: t("title"),
    description: t("body"),
    alternates: {
      canonical: `/${locale}/menus`,
      languages: { en: "/en/menus", tr: "/tr/menus", "x-default": "/en/menus" },
    },
  };
}

function one(value: string | string[] | undefined): string {
  return (typeof value === "string" ? value : "").trim().slice(0, 100);
}

export default async function MenuDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const q = one(query.q);
  const city = one(query.city);
  const cursor = one(query.cursor) || undefined;
  const t = await getTranslations("MenuDirectory");
  const result = await searchMenus(q, city, cursor);
  const field =
    "mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base";

  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-semibold break-words">{t("title")}</h1>
      <p className="mt-2 text-base text-muted-foreground">{t("body")}</p>
      <form
        method="get"
        className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_auto]"
      >
        <label className="block text-sm font-medium">
          {t("search")}
          <input name="q" defaultValue={q} maxLength={100} className={field} />
        </label>
        <label className="block text-sm font-medium">
          {t("city")}
          <input
            name="city"
            defaultValue={city}
            maxLength={100}
            className={field}
          />
        </label>
        <button
          type="submit"
          className="min-h-12 self-end rounded-2xl bg-primary px-5 font-semibold text-primary-foreground"
        >
          {t("submit")}
        </button>
      </form>

      {result === null && (
        <div className="mt-6">
          <Banner variant="error" title={t("error")} />
        </div>
      )}
      {result?.data.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed p-6">
          {t("empty")}
        </p>
      )}
      <ul className="mt-6 grid gap-3">
        {result?.data.map((menu) => (
          <li key={`${menu.businessSlug}/${menu.menuSlug}`}>
            <Link
              href={`/menus/${menu.businessSlug}/${menu.menuSlug}`}
              className="block min-w-0 rounded-2xl border bg-card p-4 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="block text-xl font-semibold break-words">
                {menu.businessName}
              </span>
              <span className="block text-base break-words">
                {menu.menuName}
              </span>
              <span className="block text-sm text-muted-foreground">
                {[menu.district, menu.city].filter(Boolean).join(", ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {result?.meta.hasMore && result.meta.nextCursor && (
        <Link
          href={`/menus?${new URLSearchParams({
            ...(q && { q }),
            ...(city && { city }),
            cursor: result.meta.nextCursor,
          })}`}
          className="mt-4 inline-flex min-h-11 items-center rounded-2xl border px-4 font-medium"
        >
          {t("more")}
        </Link>
      )}
    </main>
  );
}
