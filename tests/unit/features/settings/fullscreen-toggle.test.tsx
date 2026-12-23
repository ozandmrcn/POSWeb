// @vitest-environment jsdom
/*
 * FullscreenToggle tests (Web PLAN 16.12). The browser Fullscreen API is
 * stubbed: supported browsers enter and exit fullscreen on explicit toggle,
 * unsupported browsers (for example iOS Safari outside a PWA) hide the
 * control instead of showing a button that does nothing, and exiting with
 * ESC persists the preference off.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { FullscreenToggle } from "@/features/settings/components/fullscreen-toggle";

function messagesFor(locale: "en" | "tr") {
  return locale === "en" ? enMessages : trMessages;
}

function toggleName(locale: "en" | "tr") {
  const m = messagesFor(locale).LocalSettings;
  return m.toggleLabel.replace("{app}", m.fullscreenLabel);
}

function stubFullscreen(supported: boolean) {
  const docElement = document.documentElement;
  const requestFullscreen = vi.fn().mockResolvedValue(undefined);
  const exitFullscreen = vi.fn().mockResolvedValue(undefined);

  if (supported) {
    Object.defineProperty(document, "fullscreenEnabled", {
      value: true,
      configurable: true,
    });
    Object.defineProperty(docElement, "requestFullscreen", {
      value: requestFullscreen,
      configurable: true,
    });
    Object.defineProperty(document, "exitFullscreen", {
      value: exitFullscreen,
      configurable: true,
    });
  } else {
    Object.defineProperty(document, "fullscreenEnabled", {
      value: false,
      configurable: true,
    });
    Object.defineProperty(docElement, "requestFullscreen", {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(document, "exitFullscreen", {
      value: undefined,
      configurable: true,
    });
  }
  Object.defineProperty(document, "fullscreenElement", {
    value: null,
    configurable: true,
    writable: true,
  });
  return { requestFullscreen, exitFullscreen };
}

function dispatchFullscreenChange(element: Element | null) {
  act(() => {
    Object.defineProperty(document, "fullscreenElement", {
      value: element,
      configurable: true,
      writable: true,
    });
    document.dispatchEvent(new Event("fullscreenchange"));
  });
}

function renderToggle(locale: "en" | "tr", supported: boolean, active = false) {
  const messages = messagesFor(locale);
  const api = stubFullscreen(supported);
  const toggled: boolean[] = [];
  render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <FullscreenToggle
        active={active}
        onToggle={(next) => toggled.push(next)}
        toggleLabel={toggleName(locale)}
      />
    </NextIntlClientProvider>,
  );
  return { api, toggled };
}

afterEach(cleanup);

describe("FullscreenToggle", () => {
  describe.each(["en", "tr"] as const)("in %s", (locale) => {
    it("hides the control when fullscreen is unsupported", () => {
      renderToggle(locale, false);

      expect(
        screen.queryByRole("button", { name: toggleName(locale) }),
      ).toBeNull();
    });

    it("renders an accessible toggle when fullscreen is supported", () => {
      renderToggle(locale, true);

      const button = screen.getByRole("button", { name: toggleName(locale) });
      expect(button.getAttribute("aria-pressed")).toBe("false");
    });

    it("enters fullscreen on toggle and reflects the pressed state", () => {
      const { api } = renderToggle(locale, true);
      const button = screen.getByRole("button", { name: toggleName(locale) });

      fireEvent.click(button);
      expect(api.requestFullscreen).toHaveBeenCalledTimes(1);

      dispatchFullscreenChange(document.documentElement);
      expect(button.getAttribute("aria-pressed")).toBe("true");
    });

    it("exits fullscreen on toggle", () => {
      const { api } = renderToggle(locale, true);
      const button = screen.getByRole("button", { name: toggleName(locale) });

      dispatchFullscreenChange(document.documentElement);
      expect(button.getAttribute("aria-pressed")).toBe("true");

      fireEvent.click(button);
      expect(api.exitFullscreen).toHaveBeenCalledTimes(1);
    });

    it("persists the preference off when the user exits with ESC", () => {
      const { toggled } = renderToggle(locale, true);
      const button = screen.getByRole("button", { name: toggleName(locale) });

      fireEvent.click(button);
      dispatchFullscreenChange(document.documentElement);

      dispatchFullscreenChange(null);
      expect(toggled).toContain(false);
      expect(button.getAttribute("aria-pressed")).toBe("false");
    });
  });
});
