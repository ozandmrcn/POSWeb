/*
 * Cafes often name tables just "3" or "B12". Alone in a sentence that reads
 * like a count, so such a name gets the word "Table" in front of it.
 */
export function isTableNumber(name: string): boolean {
  return /^\p{L}?\d+$/u.test(name.trim());
}
