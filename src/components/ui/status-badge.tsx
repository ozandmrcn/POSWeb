"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type Status = "free" | "occupied" | "paid" | "readonly" | "error";

const colors: Record<Status, string> = {
  free: "bg-status-free/15 text-status-free",
  occupied: "bg-status-occupied/15 text-status-occupied",
  paid: "bg-status-paid/15 text-status-paid",
  readonly: "bg-status-readonly/15 text-status-readonly",
  error: "bg-status-error/15 text-status-error",
};

export function StatusBadge({ status }: { status: Status }) {
  const t = useTranslations("StatusBadge");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm",
        colors[status],
      )}
    >
      <span aria-hidden="true">●</span>
      {t(status)}
    </span>
  );
}
