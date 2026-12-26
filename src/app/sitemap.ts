import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { readSitemapMenus } from "@/features/public-menu/server";

/* The backend answers menus in pages; this is a safety limit, not a target. */
const MAX_MENU_PAGES = 50;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Listed menus change at any time, so the file is built per request.
  await connection();
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";
  const routes = [
    "",
    "/features",
    "/pricing",
    "/menus",
    "/contact",
    "/terms",
    "/privacy",
    "/cookies",
  ];
  const menus: { path: string; lastModified: Date }[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_MENU_PAGES; page += 1) {
    const result = await readSitemapMenus(cursor);
    for (const menu of result?.data ?? []) {
      menus.push({
        path: `/menus/${menu.businessSlug}/${menu.menuSlug}`,
        lastModified: new Date(menu.lastModified),
      });
    }
    if (!result?.meta.hasMore || !result.meta.nextCursor) break;
    cursor = result.meta.nextCursor;
  }
  const entries: MetadataRoute.Sitemap = [];
  for (const locale of ["en", "tr"]) {
    for (const route of routes) {
      entries.push({
        url: `${base}/${locale}${route}`,
        lastModified: new Date(),
      });
    }
    for (const menu of menus) {
      entries.push({
        url: `${base}/${locale}${menu.path}`,
        lastModified: menu.lastModified,
      });
    }
  }
  return entries;
}
