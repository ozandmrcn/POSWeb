/*
 * Locale proxy: next-intl resolves an explicit prefix, then the saved cookie,
 * then Accept-Language. This wrapper only supplies the final default from the
 * Vercel country header, so a Turkey hint is used when no stronger signal
 * exists. `src/proxy.ts` replaces the deprecated `middleware.ts` in Next.js 16.
 */
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { defaultLocaleForRequest } from "@/i18n/locale-detection";
import { routing } from "@/i18n/routing";

export default function proxy(request: NextRequest) {
  const handleI18nRouting = createMiddleware({
    ...routing,
    defaultLocale: defaultLocaleForRequest(request.headers),
  });

  return handleI18nRouting(request);
}

export const config = {
  // Pages only: API routes, internal Next.js paths, Vercel internals and
  // static files with a dot must not be locale-redirected.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
