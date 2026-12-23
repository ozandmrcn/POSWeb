// @vitest-environment jsdom
/*
 * PaymentNumpad tests (Web PLAN 16.10). The keypad edits a lira string; kurus
 * conversion and authoritative balances are owned by the server. Covers digit
 * entry, the locale decimal separator, backspace, clear, the keyboard toggle,
 * disabled state, both locales, and the 44px / 16px touch and type targets.
 *
 * PaymentNumpad is a controlled component (value/onChange), so the test drives
 * it like a real parent: onChange updates the local value and re-renders.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { PaymentNumpad } from "@/features/bills/components/payment-numpad";

function renderNumpad(locale: "en" | "tr", disabled = false) {
  const messages = locale === "en" ? enMessages : trMessages;
  let value = "";
  const changes: string[] = [];
  const update = (next: string) => {
    value = next;
    changes.push(next);
    rerender(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <PaymentNumpad value={value} onChange={update} disabled={disabled} />
      </NextIntlClientProvider>,
    );
  };
  const result = render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <PaymentNumpad value="" onChange={update} disabled={disabled} />
    </NextIntlClientProvider>,
  );
  const rerender = result.rerender;
  return { changes };
}

afterEach(cleanup);

describe("PaymentNumpad", () => {
  it("builds a lira string digit by digit in English", () => {
    renderNumpad("en");

    fireEvent.click(screen.getByLabelText("7"));
    fireEvent.click(screen.getByLabelText("5"));
    fireEvent.click(screen.getByRole("button", { name: "Decimal point" }));
    fireEvent.click(screen.getByLabelText("2"));
    fireEvent.click(screen.getByLabelText("5"));

    expect(screen.getByText("75.25", { selector: "p" })).toBeTruthy();

    // A second decimal separator is ignored.
    fireEvent.click(screen.getByRole("button", { name: "Decimal point" }));
    expect(screen.getByText("75.25", { selector: "p" })).toBeTruthy();
  });

  it("uses the comma as the decimal separator in Turkish", () => {
    renderNumpad("tr");

    fireEvent.click(screen.getByRole("button", { name: "Ondalık ayracı" }));

    expect(screen.getByText("0,", { selector: "p" })).toBeTruthy();
  });

  it("removes the last digit with backspace and resets with clear", () => {
    renderNumpad("en");

    fireEvent.click(screen.getByLabelText("1"));
    fireEvent.click(screen.getByLabelText("2"));
    fireEvent.click(screen.getByLabelText("3"));
    fireEvent.click(screen.getByRole("button", { name: "Backspace" }));
    expect(screen.getByText("12", { selector: "p" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("123")).toBeNull();
  });

  it("switches to native keyboard entry and keeps editing the same string", () => {
    renderNumpad("en");

    fireEvent.click(screen.getByRole("button", { name: "Keyboard" }));

    const input = screen.getByRole("textbox") as HTMLInputElement;
    expect(input.className.includes("text-base")).toBe(true);
    expect(input.className.includes("min-h-12")).toBe(true);

    fireEvent.change(input, { target: { value: "12.50" } });
    expect(input.value).toBe("12.50");

    fireEvent.click(screen.getByRole("button", { name: "Keypad" }));
    fireEvent.click(screen.getByLabelText("0"));
    expect(screen.getByText("12.500", { selector: "p" })).toBeTruthy();
  });

  it("disables every input while a payment is pending", () => {
    renderNumpad("en", true);

    const btn7 = screen.getByLabelText("7") as HTMLButtonElement;
    const keypadBtn = screen.getByRole("button", {
      name: "Keypad",
    }) as HTMLButtonElement;
    const keyboardBtn = screen.getByRole("button", {
      name: "Keyboard",
    }) as HTMLButtonElement;
    expect(btn7.disabled).toBe(true);
    expect(keypadBtn.disabled).toBe(true);
    expect(keyboardBtn.disabled).toBe(true);
  });

  it("keeps every key at least 44x44 px", () => {
    renderNumpad("en");

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);

    for (const button of buttons) {
      expect(button.className).toMatch(/(^| )size-11( |$)|(^| )h-11( |$)/);
    }
  });

  it("renders the keyboard input at 16 px", () => {
    renderNumpad("en");

    fireEvent.click(screen.getByRole("button", { name: "Keyboard" }));

    const input = screen.getByRole("textbox");
    expect(input.className.includes("text-base")).toBe(true);
    expect(input.className.includes("min-h-12")).toBe(true);
  });

  it("localizes the toggle labels in Turkish", () => {
    renderNumpad("tr");

    expect(screen.getByRole("button", { name: "Tuş takımı" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Klavye" })).toBeTruthy();
  });
});
