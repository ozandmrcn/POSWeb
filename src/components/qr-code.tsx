/*
 * A QR code drawn in the browser from a value (the same writer the QR menus
 * use). Always black on white so it scans in both themes and on paper.
 */
"use client";

import { useEffect, useRef } from "react";

const SIZE = 480;

export function QrCode({ value, label }: { value: string; label: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    void import("@zxing/browser").then(({ BrowserQRCodeSvgWriter }) => {
      if (!active) return;
      const svg = new BrowserQRCodeSvgWriter().write(value, SIZE, SIZE);
      svg.setAttribute("width", "100%");
      svg.setAttribute("height", "100%");
      svg.setAttribute("viewBox", `0 0 ${SIZE} ${SIZE}`);
      svg.setAttribute("aria-hidden", "true");
      boxRef.current?.replaceChildren(svg);
    });
    return () => {
      active = false;
    };
  }, [value]);

  return (
    <div
      ref={boxRef}
      role="img"
      aria-label={label}
      className="mx-auto mt-3 aspect-square w-full max-w-48 rounded-2xl border bg-white p-1"
    />
  );
}
