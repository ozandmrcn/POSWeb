/*
 * Shared auth form fields (Web PLAN 3.3).
 *
 * One implementation for labelled text/password inputs so login and
 * register cannot drift on the accessibility rules: a visible
 * `<label htmlFor>` (never placeholder-only), 16px input text via the
 * shared Input token (no iOS focus zoom), `aria-describedby` joining the
 * hint and the field error, `aria-invalid` on error, and error text that
 * is wired to the input instead of floating beside it. The password
 * variant adds a real 44px show/hide toggle button whose accessible name
 * switches between the translated show/hide labels; the input keeps its
 * 44px height in both modes.
 */
"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface FieldShellProps {
  label: string;
  error?: string;
  hint?: string;
  children: (ids: { inputId: string; describedBy?: string }) => ReactNode;
}

function FieldShell({ label, error, hint, children }: FieldShellProps) {
  const autoId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const inputId = `auth-${autoId}`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-base font-medium text-foreground"
      >
        {label}
      </label>
      {children({ inputId, describedBy })}
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-base text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps {
  label: string;
  error?: string;
  type: "email" | "text";
  autoComplete: string;
  inputMode?: "email" | "text" | "numeric";
  disabled?: boolean;
  inputProps: Record<string, unknown>;
}

export function AuthTextField({
  label,
  error,
  type,
  autoComplete,
  inputMode,
  disabled,
  inputProps,
}: TextFieldProps) {
  return (
    <FieldShell label={label} error={error}>
      {({ inputId, describedBy }) => (
        <Input
          id={inputId}
          type={type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...inputProps}
        />
      )}
    </FieldShell>
  );
}

interface PasswordFieldProps {
  label: string;
  error?: string;
  hint?: string;
  autoComplete: "current-password" | "new-password";
  disabled?: boolean;
  showLabel: string;
  hideLabel: string;
  inputProps: Record<string, unknown>;
}

export function AuthPasswordField({
  label,
  error,
  hint,
  autoComplete,
  disabled,
  showLabel,
  hideLabel,
  inputProps,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? hideLabel : showLabel;

  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ inputId, describedBy }) => (
        <div className="relative min-w-0">
          <Input
            id={inputId}
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="pr-14"
            {...inputProps}
          />
          <button
            type="button"
            aria-label={toggleLabel}
            aria-pressed={visible}
            disabled={disabled}
            onClick={() => setVisible((value) => !value)}
            className={cn(
              "touch-target absolute top-0 right-0 grid size-11 place-items-center rounded-r-lg text-muted-foreground",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            )}
          >
            {visible ? (
              <EyeOff aria-hidden="true" className="size-5" />
            ) : (
              <Eye aria-hidden="true" className="size-5" />
            )}
          </button>
        </div>
      )}
    </FieldShell>
  );
}
