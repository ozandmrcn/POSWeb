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
import { Toaster } from "@/components/ui/toast";
import { Fraunces, Inter } from "next/font/google";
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
import "../globals.css";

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
    openGraph: {
      title: t("title"),
      description: t("description"),
      type: "website",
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

export default async function LocaleLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const t = await getTranslations("ComponentsPage");

  return (
    <html lang={locale} className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-dvh bg-background text-foreground antialiased font-sans">
        <NextIntlClientProvider locale={locale} messages={messages}>
          {/* One toast viewport for the whole app; its close button gets the
              localized dismiss label here so feature code never hard-codes it. */}
          <Toaster closeLabel={t("toast.close")}>{children}</Toaster>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
