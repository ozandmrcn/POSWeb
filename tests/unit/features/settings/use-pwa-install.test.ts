// @vitest-environment jsdom
/*
 * usePwaInstall (Web PLAN 28.3): the browser's install window when it offered
 * one, written steps otherwise, and nothing in the installed app.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getInstallHelp,
  usePwaInstall,
} from "@/features/settings/hooks/use-pwa-install";
import { resetPwaInstallForTests } from "@/features/settings/pwa-install-store";

function stubMatchMedia(matches: Record<string, boolean>) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: Boolean(matches[query]),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

function fireBeforeInstallPrompt() {
  const event = new Event("beforeinstallprompt");
  // The hook calls preventDefault on it.
  Object.defineProperty(event, "prompt", {
    value: vi.fn().mockResolvedValue(undefined),
  });
  Object.defineProperty(event, "userChoice", {
    value: Promise.resolve({ outcome: "accepted" }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
}

afterEach(() => {
  resetPwaInstallForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("usePwaInstall", () => {
  beforeEach(() => {
    stubMatchMedia({ "(display-mode: standalone)": false });
  });

  it("opens the browser's install window when it offered one", async () => {
    const { result } = renderHook(() => usePwaInstall());
    fireBeforeInstallPrompt();
    await waitFor(() => expect(result.current.canPrompt).toBe(true));

    let outcome: string | null = null;
    await act(async () => {
      outcome = await result.current.install();
    });
    expect(outcome).toBe("accepted");
    expect(result.current.help).toBeNull();
  });

  it("keeps a prompt that fired before any button was on screen", () => {
    fireBeforeInstallPrompt();
    const { result } = renderHook(() => usePwaInstall());
    expect(result.current.canPrompt).toBe(true);
  });

  it("shows written steps when there is no install window", async () => {
    const { result } = renderHook(() => usePwaInstall());
    await act(async () => {
      await result.current.install();
    });
    expect(result.current.help).not.toBeNull();
  });

  it("is not offered once installed", async () => {
    const { result } = renderHook(() => usePwaInstall());
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    await waitFor(() => expect(result.current.available).toBe(false));
  });
});

describe("getInstallHelp", () => {
  it.each([
    ["Mozilla/5.0 (iPhone) Safari/604.1", true, "ios"],
    ["Mozilla/5.0 (Macintosh) Version/18 Safari/605.1", true, "safari"],
    ["Mozilla/5.0 (Windows NT 10.0) Firefox/140.0", true, "firefox"],
    ["Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537.36", true, "menu"],
    [
      "Mozilla/5.0 (Linux; Android 15) Chrome/140 Safari/537.36",
      false,
      "insecure",
    ],
  ])("%s (secure: %s) reads %s", (userAgent, secure, help) => {
    expect(getInstallHelp(userAgent, secure)).toBe(help);
  });
});
