/*
 * Turkish-insensitive string normalization and matching utilities (PLAN item 6.3).
 *
 * Mirrors the backend's normalizeProductImageText from
 * libs/contracts/src/catalog/product-image-matching.ts so the MSW mock
 * behaves like the real API. The normalization:
 * - Folds Turkish dotted/dotless I correctly
 * - Strips diacritics (NFKD decomposition + remove combining marks)
 * - Collapses non-alphanumeric runs to single spaces
 * - Trims
 */
export function normalizeTurkishText(input: string): string {
  return input
    .replaceAll("İ", "i")
    .replaceAll("I", "ı")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("ı", "i")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/*
 * Turkish-insensitive match check. Returns true if the query matches
 * the target after normalization (exact, prefix, or contains).
 */
export function turkishInsensitiveMatch(
  target: string,
  query: string,
): boolean {
  const normalizedTarget = normalizeTurkishText(target);
  const normalizedQuery = normalizeTurkishText(query);
  if (!normalizedQuery) return true;
  return (
    normalizedTarget === normalizedQuery ||
    normalizedTarget.startsWith(normalizedQuery) ||
    normalizedTarget.includes(normalizedQuery)
  );
}
