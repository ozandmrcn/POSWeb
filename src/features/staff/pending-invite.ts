/*
 * The staff invite a visitor is currently answering.
 *
 * An invite travels as `/invite-redeem#code=...`. The code sits in the URL
 * fragment on purpose: it is a single-use credential, and a browser never sends
 * the fragment to a server, a log or a `Referer` header. The path has no locale,
 * so each phone opens it in its own language; browsers keep the fragment across
 * that redirect.
 *
 * The invite must stay on screen until the visitor joins or declines. A reload
 * is covered by the fragment, but in-app navigation (the language switcher, the
 * login page) drops it, so the code is also held in memory for this tab. It is
 * never written to browser storage.
 */
"use client";

import { useSyncExternalStore } from "react";

const INVITE_PATH = "/invite-redeem";
/** Mirrors the backend limits (20 to 128) and its base64url alphabet. */
const CODE_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

let rememberedCode: string | null = null;
const listeners = new Set<() => void>();

function codeFromHash(hash: string): string | null {
  const code = new URLSearchParams(hash.replace(/^#/, "")).get("code")?.trim();
  return code && CODE_PATTERN.test(code) ? code : null;
}

export function buildInviteUrl(origin: string, code: string): string {
  return `${origin}${INVITE_PATH}#code=${encodeURIComponent(code)}`;
}

/**
 * Reads what a person pasted or scanned: the bare code or the whole link. Only
 * the code is taken from a link; its address is never opened.
 */
export function parseInvite(text: string): string | null {
  const value = text.trim();
  if (CODE_PATTERN.test(value)) return value;
  try {
    const url = new URL(value);
    return url.pathname.replace(/\/$/, "").endsWith(INVITE_PATH)
      ? codeFromHash(url.hash)
      : null;
  } catch {
    return null;
  }
}

function notify() {
  for (const listener of listeners) listener();
}

export function setPendingInvite(code: string) {
  rememberedCode = code;
  notify();
}

/** After joining or declining: drop the code from memory and the address bar. */
export function clearPendingInvite() {
  rememberedCode = null;
  if (codeFromHash(window.location.hash)) {
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }
  notify();
}

function subscribe(onChange: () => void) {
  const syncFromAddress = () => {
    const code = codeFromHash(window.location.hash);
    if (code) rememberedCode = code;
    onChange();
  };
  syncFromAddress();
  listeners.add(onChange);
  // Scanning a second invite while this page is open only changes the hash.
  window.addEventListener("hashchange", syncFromAddress);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("hashchange", syncFromAddress);
  };
}

export function usePendingInvite(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => rememberedCode ?? codeFromHash(window.location.hash),
    () => null,
  );
}
