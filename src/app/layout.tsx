/*
 * Root layout: sets the document language and the mobile viewport policy.
 * The viewport keeps zoom enabled for accessibility and uses viewport-fit=cover
 * so later POS shell bars can respect safe-area insets on notched devices.
 */
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "POSWeb",
  description: "Order and bill tracking for cafes.",
};

// Zoom is deliberately unrestricted; viewport-fit=cover lets future fixed bars
// use env(safe-area-inset-*) without cutting off content.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
