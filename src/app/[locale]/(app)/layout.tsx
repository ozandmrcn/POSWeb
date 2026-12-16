/*
 * Authenticated POS app layout (item 1.2). Renders the app shell
 * (bottom navigation on phones, side rail from md, full sidebar from
 * xl) around every app page. Server-rendered: the shell's client island
 * only owns active-link state. Wraps the shell in the QueryProvider
 * (plan 3.3) so app screens can use TanStack Query hooks. PosRouteGuard owns
 * signed-out/claim-less/access decisions while AppShell remains the POS OS
 * chrome; the provider ships with the app segment only, never marketing.
 */
import type { ReactNode } from "react";
import { PosRouteGuard } from "@/components/layout/pos-route-guard";
import { QueryProvider } from "@/components/providers/query-provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <PosRouteGuard>{children}</PosRouteGuard>
    </QueryProvider>
  );
}
