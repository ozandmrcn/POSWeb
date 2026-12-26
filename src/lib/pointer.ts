/*
 * Keeps a drag's events on its element. Capture is best-effort: it throws
 * when the pointer is already gone (and for synthetic events), and a swipe
 * must still follow the finger then.
 */
export function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture?.(pointerId);
  } catch {
    // The pointer ended before the capture.
  }
}
