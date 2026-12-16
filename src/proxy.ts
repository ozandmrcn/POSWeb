/*
 * Locale proxy: next-intl resolves an explicit prefix, then the saved cookie,
 * then Accept-Language. This wrapper only supplies the final default from the
 * Vercel country header, so a Turkey hint is used when no stronger signal
 * exists. `src/proxy.ts` replaces the deprecated `middleware.ts` in Next.js 16.
 */
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { defaultLocaleForRequest } from "@/i18n/locale-detection";
import { paymentReturnLocale } from "@/i18n/payment-return-locale";
import { routing } from "@/i18n/routing";

export default function proxy(request: NextRequest) {
  const pathLocale = request.nextUrl.pathname.split("/")[1];
  const localeCookieName =
    typeof routing.localeCookie === "object" &&
    typeof routing.localeCookie.name === "string"
      ? routing.localeCookie.name
      : "NEXT_LOCALE";
  const callbackLocale = paymentReturnLocale({
    pathLocale,
    cookieLocale: request.cookies.get(localeCookieName)?.value,
    paymentCookieLocale: request.cookies.get("PAYMENT_LOCALE")?.value,
    status: request.nextUrl.searchParams.get("status"),
  });

  if (callbackLocale && pathLocale !== callbackLocale) {
    const url = request.nextUrl.clone();
    url.pathname = `/${callbackLocale}${request.nextUrl.pathname.slice(3)}`;
    return NextResponse.redirect(url);
  }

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
