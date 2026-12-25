/*
 * Copy text from a user-initiated browser action. The Clipboard API requires
 * a secure context, so the textarea fallback keeps local HTTP and trusted
 * network development URLs usable without changing the production contract.
 */

export async function copyTextToClipboard(text: string): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to the legacy browser path when Clipboard API is blocked.
    }
  }

  if (typeof document === "undefined") throw new Error("Clipboard unavailable");

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  // A dialog traps focus: a field outside it cannot be selected.
  const host =
    document.activeElement?.closest('[role="dialog"]') ?? document.body;
  host.appendChild(textarea);
  textarea.focus();
  textarea.select();

  try {
    if (!document.execCommand("copy")) throw new Error("Clipboard copy failed");
  } finally {
    textarea.remove();
  }
}
