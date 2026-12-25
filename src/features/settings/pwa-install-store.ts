/*
 * The browser fires `beforeinstallprompt` once, soon after the first load and
 * long before any screen with an install button exists. This store listens from
 * the moment the root layout imports it and keeps the event for later.
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function setDeferredPrompt(event: BeforeInstallPromptEvent | null) {
  deferredPrompt = event;
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    setDeferredPrompt(event as BeforeInstallPromptEvent);
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    setDeferredPrompt(null);
  });
}

export function subscribePwaInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getDeferredPrompt = () => deferredPrompt;

export const getIsInstalled = () =>
  installed ||
  (typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches);

export function resetPwaInstallForTests() {
  installed = false;
  setDeferredPrompt(null);
}
