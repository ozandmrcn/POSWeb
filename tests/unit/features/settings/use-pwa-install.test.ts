// @vitest-environment jsdom
/*
 * usePwaInstall states (Web PLAN 28.3): promptable after beforeinstallprompt,
 * installed after appinstalled / standalone display mode, iOS hint when there
 * is no prompt, and a null prompt when the browser has nothing to show.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePwaInstall } from "@/features/settings/hooks/use-pwa-install";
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

  it("is idle when the browser has no prompt", () => {
    const { result } = renderHook(() => usePwaInstall());
    expect(result.current.status).toBe("idle");
    expect(result.current.canPrompt).toBe(false);
  });

  it("becomes promptable after beforeinstallprompt and prompts", async () => {
    const { result } = renderHook(() => usePwaInstall());
    fireBeforeInstallPrompt();
    await waitFor(() => expect(result.current.status).toBe("promptable"));
    expect(result.current.canPrompt).toBe(true);

    let outcome: string | null = null;
    await act(async () => {
      outcome = await result.current.prompt();
    });
    expect(outcome).toBe("accepted");
    await waitFor(() => expect(result.current.status).toBe("idle"));
  });

  it("reports installed after appinstalled", async () => {
    const { result } = renderHook(() => usePwaInstall());
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    await waitFor(() => expect(result.current.isInstalled).toBe(true));
    expect(result.current.status).toBe("installed");
  });

  it("shows the iOS guidance instead of a prompt when there is none", async () => {
    stubMatchMedia({ "(display-mode: standalone)": false });
    vi.stubGlobal("navigator", {
      ...navigator,
      userAgent: "iPhone Safari",
    });
    const { result } = renderHook(() => usePwaInstall());
    expect(result.current.isIOS).toBe(true);
    let outcome: string | null = "sentinel";
    await act(async () => {
      outcome = await result.current.prompt();
    });
    expect(outcome).toBeNull();
    expect(result.current.showIOSGuidance).toBe(true);
    act(() => result.current.dismissIOSGuidance());
    expect(result.current.showIOSGuidance).toBe(false);
  });

  it("keeps a prompt that fired before any button was on screen", () => {
    fireBeforeInstallPrompt();
    const { result } = renderHook(() => usePwaInstall());
    expect(result.current.canPrompt).toBe(true);
  });
});
