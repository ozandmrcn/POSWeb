import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";
  const routes = [
    "",
    "/features",
    "/pricing",
    "/contact",
    "/terms",
    "/privacy",
    "/cookies",
  ];
  const entries: MetadataRoute.Sitemap = [];
  for (const locale of ["en", "tr"]) {
    for (const route of routes) {
      entries.push({
        url: `${base}/${locale}${route}`,
        lastModified: new Date(),
      });
    }
  }
  return entries;
}
