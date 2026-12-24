// @vitest-environment jsdom
/* The loader is pinned to the screen by default and stays in flow inline. */
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { PosOsLoader } from "@/components/layout/pos-os-loader";

afterEach(cleanup);

describe.each([
  ["en", enMessages],
  ["tr", trMessages],
] as const)("PosOsLoader (%s)", (locale, messages) => {
  const show = (inline: boolean) =>
    render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <PosOsLoader inline={inline} />
      </NextIntlClientProvider>,
    );

  it("is fixed to the whole screen and lets clicks through", () => {
    show(false);
    const root = screen.getByRole("main");
    expect(root.classList).toContain("fixed");
    expect(root.classList).toContain("inset-0");
    expect(root.classList).toContain("pointer-events-none");
    expect(screen.getByRole("status").textContent).toBe(messages.POSOS.loading);
  });

  it("stays in its panel without a second main landmark when inline", () => {
    const { container } = show(true);
    expect(screen.queryByRole("main")).toBeNull();
    const root = container.querySelector('[data-pos-os-loader="inline"]');
    expect(root).not.toBeNull();
    expect(root!.classList).not.toContain("fixed");
  });
});
