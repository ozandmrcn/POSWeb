// @vitest-environment jsdom
/* Date field: Turkish text with a native calendar, native input elsewhere. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateInput } from "@/components/date-input";
import enMessages from "../../../messages/en.json";
import trMessages from "../../../messages/tr.json";

const onValue = vi.fn();

function Harness() {
  const [value, setValue] = useState("2026-02-01");
  return (
    <>
      <label htmlFor="day">Day</label>
      <DateInput
        id="day"
        label="Day"
        value={value}
        onValueChange={(next) => {
          onValue(next);
          setValue(next);
        }}
      />
      <button onClick={() => setValue("2026-12-24")}>Today</button>
    </>
  );
}

const open = (locale: "en" | "tr") =>
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "tr" ? trMessages : enMessages}
    >
      <Harness />
    </NextIntlClientProvider>,
  );
const field = () => screen.getByLabelText<HTMLInputElement>("Day");
const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });

afterEach(() => {
  cleanup();
  onValue.mockClear();
});

describe("DateInput", () => {
  it("keeps the native input in English", () => {
    open("en");
    expect(field().type).toBe("date");
    expect(field().value).toBe("2026-02-01");
  });

  it("shows and reads day-month-year in Turkish", () => {
    open("tr");
    expect(field().value).toBe("01.02.2026");
    type("");
    expect(onValue).toHaveBeenLastCalledWith("");
    type("05032026");
    expect(field().value).toBe("05.03.2026");
    expect(onValue).toHaveBeenLastCalledWith("2026-03-05");
  });

  it("keeps an impossible date visible, marks it and reports no value", () => {
    open("tr");
    fireEvent.focus(field());
    type("31.02.2026");
    expect(field().getAttribute("aria-invalid")).toBeNull();
    fireEvent.blur(field());
    expect(field().value).toBe("31.02.2026");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(onValue).toHaveBeenLastCalledWith("");
    // A value from outside replaces the unreadable text.
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(field().value).toBe("24.12.2026");
  });

  it("opens the native calendar and takes its choice", () => {
    const { container } = open("tr");
    const picker =
      container.querySelector<HTMLInputElement>("input[type=date]")!;
    picker.showPicker = vi.fn();
    fireEvent.click(screen.getByRole("button", { name: "Takvimden seç: Day" }));
    expect(picker.showPicker).toHaveBeenCalledOnce();
    fireEvent.change(picker, { target: { value: "2026-07-09" } });
    expect(field().value).toBe("09.07.2026");
  });
});
