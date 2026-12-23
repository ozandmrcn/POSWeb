/*
 * One action of a table dialog as a large tile: icon above, name below. Shared
 * by the "…" menu and quick pay, so the steps of one task look the same.
 */
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function ActionTile({
  icon: Icon,
  label,
  hint,
  primary = false,
  destructive = false,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children" | "type"> & {
  icon: LucideIcon;
  label: string;
  /** Why the action is not available. */
  hint?: string;
  primary?: boolean;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-24 min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border bg-background p-2 text-center text-base leading-tight font-semibold transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-28 [@media(hover:hover)]:hover:border-primary/60 [@media(hover:hover)]:hover:bg-muted",
        primary && "border-primary bg-primary/10",
        className,
      )}
      {...props}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "size-7 shrink-0",
          destructive ? "text-destructive" : "text-primary",
        )}
      />
      <span className="max-w-full break-words">{label}</span>
      {hint && (
        <span className="text-xs font-normal text-muted-foreground">
          {hint}
        </span>
      )}
    </button>
  );
}
