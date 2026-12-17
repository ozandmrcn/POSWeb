/*
 * Admin layout (item 1.2): renders the admin shell and marks the whole
 * segment noindex/nofollow. The admin panel uses separate administrator
 * accounts (Phase 9) and must never be indexed, even for placeholder
 * routes, so the robots directive lives here rather than per page.
 */
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/layout/admin-shell";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
