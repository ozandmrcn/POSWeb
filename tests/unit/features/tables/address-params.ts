/*
 * `useSearchParams` for tests: follows the jsdom address, also after
 * `history.replaceState`, as Next.js does. Used from a `next/navigation` mock:
 *
 *   vi.mock("next/navigation", async () => ({
 *     useSearchParams: (await import("./address-params")).useAddressParams,
 *   }));
 */
import { useMemo, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const replaceState = window.history.replaceState.bind(window.history);
window.history.replaceState = (...args) => {
  replaceState(...args);
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useAddressParams() {
  const search = useSyncExternalStore(subscribe, () => window.location.search);
  return useMemo(() => new URLSearchParams(search), [search]);
}
