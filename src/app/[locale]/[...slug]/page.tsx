/*
 * Catch-all for unmatched localized URLs (plan 2.6). The root layout is the
 * top-level [locale] segment, so a URL like /en/unknown matches no page and
 * the segment not-found file alone never renders (verified against the
 * Next.js 16 not-found docs: not-found.js only catches notFound() thrown in
 * its segment, unmatched routes need a matching route or the root/global
 * convention). This catch-all always throws notFound(), which renders the
 * branded [locale]/not-found page inside the localized layout. Real routes
 * (static and route-group pages) keep priority over the catch-all, and the
 * required-segment form leaves /{locale} itself to the marketing home page.
 */
import { notFound } from "next/navigation";

export default function CatchAllPage() {
  notFound();
}
