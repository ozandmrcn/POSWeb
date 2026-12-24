// @vitest-environment jsdom
/*
 * Splitting on the payment keypad: fixed choices, a typed number of people,
 * and one person less after a payment.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { PaymentKeypad } from "@/features/bills/components/payment-keypad";

const people = () => screen.getByTestId("split").textContent;

function Harness() {
  const [value, setValue] = useState<number | null>(null);
  return (
    <>
      <PaymentKeypad
        entry=""
        onEntry={() => undefined}
        split={value}
        onSplit={setValue}
        onAll={() => setValue(null)}
        canUndo={false}
        onUndo={() => undefined}
        disabled={false}
      />
      <output data-testid="split">{value ?? "whole"}</output>
      <button onClick={() => setValue((people) => people! - 1)}>paid</button>
    </>
  );
}

function open(locale: "en" | "tr", name: string) {
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <Harness />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name }));
}
const choices = () =>
  [...screen.getAllByRole("group")[1]!.querySelectorAll("button")].map(
    (button) => button.getAttribute("aria-label"),
  );

afterEach(cleanup);

describe("PaymentKeypad split", () => {
  it("offers two to five people", () => {
    open("tr", "Böldür");
    expect(choices()).toEqual(["2 kişi", "3 kişi", "4 kişi", "5 kişi"]);
    expect(screen.getByPlaceholderText("Kendim gireyim")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "3 kişi" }));
    expect(people()).toBe("3");
    fireEvent.click(screen.getByRole("button", { name: "Böldür" }));
    expect(people()).toBe("whole");
    cleanup();
    open("en", "Split");
    expect(choices().slice(0, 2)).toEqual(["2 people", "3 people"]);
  });

  it("splits by a typed number and counts down after a payment", () => {
    open("tr", "Böldür");
    const field = screen.getByLabelText(
      "Kişi sayısını yaz",
    ) as HTMLInputElement;
    const type = (value: string) =>
      fireEvent.change(field, { target: { value } });
    fireEvent.focus(field);
    type("1");
    expect(field.value).toBe("1");
    type("12");
    expect(people()).toBe("12");
    for (const refused of ["123", "1a", "-2"]) type(refused);
    expect(people()).toBe("12");
    fireEvent.blur(field);
    expect(field.value).toBe("12 kişi");
    fireEvent.click(screen.getByRole("button", { name: "paid" }));
    expect(field.value).toBe("11 kişi");

    // Nothing typed, or zero, means the whole amount.
    fireEvent.focus(field);
    type("0");
    expect(people()).toBe("1");
    type("");
    expect(people()).toBe("1");
  });
});
