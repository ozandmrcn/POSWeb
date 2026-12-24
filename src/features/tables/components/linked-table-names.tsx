/*
 * The joined name of linked tables on one line. A group has no size limit, so
 * a long name is shortened and one tap shows all of it in place.
 */
"use client";

import { useState } from "react";
import { ChevronDown, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function LinkedTableNames({ name }: { name: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <button
      type="button"
      data-linked-names="true"
      aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}
      className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Link2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
      <span
        className={cn(
          "min-w-0",
          // Page titles are `nowrap`, which the full list must undo. Even
          // dozens of tables must leave room for the screen below.
          expanded
            ? "max-h-32 overflow-y-auto break-words whitespace-normal"
            : "truncate",
        )}
      >
        {name}
      </span>
      <ChevronDown
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 text-muted-foreground",
          expanded && "rotate-180",
        )}
      />
    </button>
  );
}
