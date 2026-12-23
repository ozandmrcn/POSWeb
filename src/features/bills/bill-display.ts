/* Display helpers for bill fields the generated schema types too loosely. */
import type { Bill } from "@/lib/api/types";

/** Who opened the bill; null for old bills without a recorded name. */
export function billOpenerName(bill: Bill | null | undefined): string | null {
  const name: unknown = bill?.openedByUserName;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}
