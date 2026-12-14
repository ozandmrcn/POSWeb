/*
 * App layout (item 1.2): every authenticated POS surface renders inside the
 * app shell. Auth guards and session handling arrive in Phase 3; this
 * layout deliberately contains no access logic so later items can add it
 * in the route-protection layer instead of inside the visual shell.
 */
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
