/*
 * Server-side reads of the unauthenticated menu endpoints, so guests and
 * search engines get rendered pages. No token is ever involved here.
 */
import type { DirectoryMenu, PublicMenu } from "./types";

function base(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

/** Null for any failure: the page then decides what to show. */
async function read<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${base()}${path}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 30 },
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export function readMenuById(qrMenuId: string) {
  return read<PublicMenu>(
    `/v1/public/qr-menus/${encodeURIComponent(qrMenuId)}`,
  );
}

export function readMenuBySlugs(businessSlug: string, menuSlug: string) {
  return read<PublicMenu>(
    `/v1/public/menus/${encodeURIComponent(businessSlug)}/${encodeURIComponent(menuSlug)}`,
  );
}

export function searchMenus(q: string, city: string, cursor?: string) {
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (city) query.set("city", city);
  if (cursor) query.set("cursor", cursor);
  return read<{
    data: DirectoryMenu[];
    meta: { hasMore: boolean; nextCursor: string | null };
  }>(`/v1/public/menus?${query.toString()}`);
}

export function readSitemapMenus(cursor?: string) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return read<{
    data: { businessSlug: string; menuSlug: string; lastModified: string }[];
    meta: { hasMore: boolean; nextCursor: string | null };
  }>(`/v1/public/sitemap/menus${query}`);
}
