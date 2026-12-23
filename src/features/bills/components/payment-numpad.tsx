/*
 * Payment numpad (Web PLAN 16.10). A touch-first 0-9 keypad inside the bill
 * payment workspace with a toggle to native keyboard entry. It only edits the
 * lira string: kurus conversion happens in the payment handler (parseKurus),
 * and the authoritative remaining balance and change are always taken from the
 * server response - never recomputed here.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

const DIGIT_ROWS = [
  ["7", "8", "9"],
  ["4", "5", "6"],
  ["1", "2", "3"],
] as const;

interface PaymentNumpadProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  label?: string;
}

export function PaymentNumpad({
  value,
  onChange,
  placeholder,
  disabled,
  label,
}: PaymentNumpadProps) {
  const t = useTranslations("BillsPage");
  const locale = useLocale();
  const [mode, setMode] = useState<"numpad" | "keyboard">("numpad");
  const inputId = "payment-amount-input";

  const decimalSeparator = locale === "tr" ? "," : ".";
  const hasDecimalSeparator = value.includes(".") || value.includes(",");

  const appendKey = (key: string) => {
    if (disabled) return;
    if (key === decimalSeparator) {
      if (hasDecimalSeparator) return;
      onChange(
        value === "" ? `0${decimalSeparator}` : `${value}${decimalSeparator}`,
      );
      return;
    }
    onChange(`${value}${key}`);
  };

  const handleBackspace = () => {
    if (disabled || value === "") return;
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled || value === "") return;
    onChange("");
  };

  return (
    <div className="mt-3 grid gap-2 sm:gap-3 min-w-0">
      {label && (
        <label htmlFor={inputId} className="block">
          <span className="text-sm font-medium">{label}</span>
        </label>
      )}
      <div
        role="group"
        aria-label={t("paymentInputToggle")}
        className="inline-flex w-full sm:max-w-md items-center rounded-2xl border bg-background p-1"
      >
        <Button
          type="button"
          size="default"
          variant={mode === "numpad" ? "default" : "outline"}
          aria-pressed={mode === "numpad"}
          onClick={() => setMode("numpad")}
          disabled={disabled}
          className="touch-target min-w-[2.75rem] flex-1"
        >
          {t("modeNumpad")}
        </Button>
        <Button
          type="button"
          size="default"
          variant={mode === "keyboard" ? "default" : "outline"}
          aria-pressed={mode === "keyboard"}
          onClick={() => setMode("keyboard")}
          disabled={disabled}
          className="touch-target min-w-[2.75rem] flex-1"
        >
          {t("modeKeyboard")}
        </Button>
      </div>

      {mode === "numpad" ? (
        <>
          {value.length > 0 && (
            <p
              id={inputId}
              className="text-right text-base font-mono tabular-nums text-muted-foreground"
              aria-live="polite"
            >
              {value}
            </p>
          )}
          <div
            className="grid grid-cols-3 gap-2"
            role="group"
            aria-label={t("numpadKeypad")}
          >
            {DIGIT_ROWS.map((row) => (
              <div key={row.join("")} className="contents">
                {row.map((digit) => (
                  <Button
                    key={digit}
                    type="button"
                    size="icon"
                    aria-label={digit}
                    onClick={() => appendKey(digit)}
                    disabled={disabled}
                    className="touch-target h-12 w-full"
                  >
                    {digit}
                  </Button>
                ))}
              </div>
            ))}
            <Button
              type="button"
              size="icon"
              aria-label={t("numpadBackspace")}
              onClick={handleBackspace}
              disabled={disabled}
              className="touch-target h-12 w-full"
            >
              &#9003;
            </Button>
            <Button
              type="button"
              size="icon"
              aria-label={t("numpadDecimal")}
              onClick={() => appendKey(decimalSeparator)}
              disabled={disabled}
              className="touch-target h-12 w-full"
            >
              {decimalSeparator}
            </Button>
            <Button
              type="button"
              size="icon"
              aria-label="0"
              onClick={() => appendKey("0")}
              disabled={disabled}
              className="touch-target h-12 w-full"
            >
              0
            </Button>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleClear}
            disabled={disabled || value === ""}
            className="min-h-11 w-full"
          >
            {t("numpadClear")}
          </Button>
        </>
      ) : (
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      )}
    </div>
  );
}
