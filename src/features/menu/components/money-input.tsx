"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";

export function MoneyInput({
  value = "",
  onChange,
  currency = "TRY",
  label,
  placeholder = "0.00",
}: {
  value: string;
  onChange: (value: string, kurus: number | null) => void;
  currency?: string;
  label: string;
  placeholder?: string;
}) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDisplayValue(value);
  }, [value]);

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value;
      setDisplayValue(raw);
      onChange(raw, parseLiraToKurus(raw));
    },
    [onChange],
  );

  const handleBlur = useCallback(() => {
    const kurus = parseLiraToKurus(displayValue);
    if (kurus !== null && kurus >= 0) {
      const formatted = kurusToLiraString(kurus);
      if (formatted !== displayValue) {
        setDisplayValue(formatted);
        onChange(formatted, kurus);
      }
    }
  }, [displayValue, onChange]);

  const formattedPreview = (() => {
    const kurus = parseLiraToKurus(displayValue);
    if (kurus === null || kurus < 0) return null;
    try {
      return formatMoney(kurus, currency, "en");
    } catch {
      return null;
    }
  })();

  return (
    <label className="flex flex-col gap-2 text-base font-medium">
      {label}
      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          value={displayValue}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          className={cn(
            "min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
          autoComplete="off"
        />
        <span
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        >
          {currency}
        </span>
      </div>
      {formattedPreview && (
        <p className="text-sm text-muted-foreground" aria-hidden="true">
          {formatMoney(kurusValueFromInput(displayValue), currency, "en")}
        </p>
      )}
    </label>
  );
}

function parseLiraToKurus(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(",", ".");
  const parts = normalized.split(".");
  const integerPart = parseInt(parts[0], 10);
  if (!Number.isInteger(integerPart) || integerPart < 0) return null;
  let fractionalPart = 0;
  if (parts[1] !== undefined) {
    const frac = parts[1].padEnd(2, "0").slice(0, 2);
    fractionalPart = parseInt(frac, 10);
    if (!Number.isInteger(fractionalPart)) return null;
  }
  return integerPart * 100 + fractionalPart;
}

function kurusToLiraString(kurus: number): string {
  const integerPart = Math.floor(kurus / 100);
  const fractionalPart = kurus % 100;
  return fractionalPart === 0
    ? integerPart.toString()
    : `${integerPart}.${fractionalPart.toString().padStart(2, "0")}`;
}

function kurusValueFromInput(input: string): number {
  const parsed = parseLiraToKurus(input);
  return parsed !== null ? parsed : 0;
}
