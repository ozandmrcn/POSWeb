/*
 * Localized root layout: supplies the request locale and messages to next-intl
 * and sets the document language. Each surface owns its header since the
 * shells landed (item 1.2), so the language switcher lives in the marketing,
 * app and admin shells rather than here. The viewport preserves zoom and
 * safe-area insets for the shell bars.
 */
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SessionProvider } from "@/components/providers/session-provider";
import { Toaster } from "@/components/ui/toast";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { Fraunces, Inter } from "next/font/google";
import { THEME_BAR_COLORS, THEME_COOKIE } from "@/lib/theme";
import "../globals.css";

const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  variable: "--font-fraunces",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");

  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001",
    ),
    title: {
      default: t("title"),
      template: `%s | ${t("siteName")}`,
    },
    description: t("description"),
    // Static files on purpose: a generated /icon route has no file extension, so
    // the locale proxy would redirect it to a page that does not exist.
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      ],
      apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      type: "website",
    },
    appleWebApp: {
      capable: true,
      title: t("siteName"),
      // "default" keeps the status bar readable in the light theme and lets
      // iOS color it with the theme-color set below.
      statusBarStyle: "default",
    },
  };
}

// Zoom is deliberately unrestricted; viewport-fit=cover lets future fixed bars
// use env(safe-area-inset-*) without cutting off content.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/*
 * Blocking pre-paint theme script (plan 1.7, decision D9). The routes are
 * partial-prerendered (Cache Components), so the static shell cannot read
 * the theme cookie on the server without blocking every route under this
 * layout; the raw shell therefore always carries the dark default. This
 * script runs synchronously in <head> while the browser parses the first
 * HTML, reads the theme cookie itself (System via prefers-color-scheme,
 * dark when absent or invalid), and sets the `dark` class before first
 * paint. The same script adds the theme-color meta, which follows the cookie
 * and so cannot be static `viewport` metadata. There is no Content Security
 * Policy in this repo, so no nonce is needed; if one is added later, this inline script needs a nonce or
 * 'unsafe-inline'. suppressHydrationWarning on <html> tells React to keep
 * the script's class/style mutation instead of reporting a mismatch.
 */
const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);var t=m?decodeURIComponent(m[1]):"dark";var dark=t==="system"?window.matchMedia("(prefers-color-scheme: dark)").matches:t!=="light";document.documentElement.classList.toggle("dark",dark);document.documentElement.style.colorScheme=dark?"dark":"light";var c=document.createElement("meta");c.name="theme-color";c.content=dark?"${THEME_BAR_COLORS.dark}":"${THEME_BAR_COLORS.light}";document.head.appendChild(c);}catch(e){}})();`;

export default async function LocaleLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const t = await getTranslations("ComponentsPage");

  return (
    <html
      lang={locale}
      className={`${fraunces.variable} ${inter.variable} dark`}
      style={{ colorScheme: "dark" }}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body
        className="min-h-dvh bg-background text-foreground antialiased font-sans"
        suppressHydrationWarning
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          {/* Session restore runs once at app start (plan 3.3); it never
              blocks rendering, screens read the restoring state instead. */}
          <SessionProvider>
            {/* One toast viewport for the whole app; its close button gets the
                localized dismiss label here so feature code never hard-codes it. */}
            <Toaster closeLabel={t("toast.close")}>
              {children}
              <ServiceWorkerRegistration />
            </Toaster>
          </SessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
