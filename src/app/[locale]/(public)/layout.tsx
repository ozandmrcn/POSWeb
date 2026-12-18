/* Public customer surface: no POS shell, session restore or authenticated guard. */
import type { ReactNode } from "react";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return children;
}
