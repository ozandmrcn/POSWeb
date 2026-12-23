/*
 * Shows the section's `modal` slot only on a payment address. Next.js keeps
 * left routes mounted in the background, but a dialog is rendered under <body>
 * and would stay on screen there, together with its unsaved payments.
 */
"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

export function PaymentModalSlot({ children }: { children: ReactNode }) {
  return /^\/tables\/[^/]+\/pay$/.test(usePathname()) ? children : null;
}
