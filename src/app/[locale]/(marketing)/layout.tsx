/*
 * Marketing layout (item 1.2): sticky header, flexible content column and
 * footer on a dvh-minimum page so the footer rests at the viewport bottom
 * on short pages. Phase 2 pages inherit sales copy and SEO from here.
 */
import type { ReactNode } from "react";
import { MarketingHeader } from "@/components/layout/marketing-header";
import { MarketingFooter } from "@/components/layout/marketing-footer";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <MarketingHeader />
      <div className="flex-1">{children}</div>
      <MarketingFooter />
    </div>
  );
}
