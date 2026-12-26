/*
 * One business setting that is on or off. The whole row is the switch, so the
 * touch target is large; people who may not change it still see the state.
 */
import { cn } from "@/lib/utils";

export function SettingSwitch({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-16 w-full items-center justify-between gap-4 rounded-3xl border bg-card p-4 text-left shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="min-w-0">
        <span className="block text-base font-semibold break-words">
          {label}
        </span>
        {description && (
          <span className="block text-base break-words text-muted-foreground">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors",
          checked ? "justify-end bg-primary" : "justify-start bg-muted",
        )}
      >
        <span className="size-5 rounded-full bg-background shadow-sm" />
      </span>
    </button>
  );
}
