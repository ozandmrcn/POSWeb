/*
 * Prints one block of plain text. The caller sets `job` after an explicit user
 * action; the sheet then opens the browser print dialog once per job object.
 *
 * The text is rendered directly under <body>: the print stylesheet hides
 * everything except this element, and inside the scrolling app shell or a
 * dialog it would be clipped to the visible area.
 */
"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export function TextPrintSheet({
  job,
  text,
}: {
  /** Identity of the print request; the same object never prints twice. */
  job: object | null;
  text: string;
}) {
  const printed = useRef<object | null>(null);

  useEffect(() => {
    if (!job || printed.current === job) return;
    printed.current = job;
    window.print();
  }, [job]);

  if (!job) return null;
  return createPortal(
    <pre className="receipt-print-text" aria-hidden="true">
      {text}
    </pre>,
    document.body,
  );
}
