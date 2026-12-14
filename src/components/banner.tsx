/*
 * Banner (item 1.3): the app-wide notice pattern built on the shadcn Alert
 * primitive. Variants carry their own icon and tone; info/success use the
 * polite status role while warning/error interrupt with role="alert".
 * Dismissal is local client state and only renders when the caller opts in
 * with both dismissible and a localized closeLabel.
 */
"use client";

import { useState, type ReactNode } from "react";
import { CircleCheck, Info, OctagonX, TriangleAlert, X } from "lucide-react";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type BannerVariant = "info" | "success" | "warning" | "error";

const VARIANT_STYLES: Record<
  BannerVariant,
  { icon: typeof Info; className?: string }
> = {
  info: { icon: Info },
  success: {
    icon: CircleCheck,
    className: "border-primary/40 bg-primary/5 [&>svg]:text-primary",
  },
  warning: {
    icon: TriangleAlert,
    className:
      "border-amber-500/50 bg-amber-500/10 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400",
  },
  error: { icon: OctagonX },
};

export function Banner({
  variant = "info",
  title,
  description,
  dismissible = false,
  closeLabel,
  children,
  className,
}: {
  variant?: BannerVariant;
  title: ReactNode;
  description?: ReactNode;
  dismissible?: boolean;
  closeLabel?: string;
  children?: ReactNode;
  className?: string;
}) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  const { icon: Icon, className: variantClassName } = VARIANT_STYLES[variant];

  return (
    <Alert
      role={variant === "warning" || variant === "error" ? "alert" : "status"}
      variant={variant === "error" ? "destructive" : "default"}
      className={cn("px-4 py-3", variantClassName, className)}
    >
      <Icon aria-hidden="true" />
      <AlertTitle className="text-base">{title}</AlertTitle>
      {description && (
        <AlertDescription className="text-base">{description}</AlertDescription>
      )}
      {children}
      {dismissible && closeLabel && (
        <AlertAction>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={closeLabel}
            onClick={() => setDismissed(true)}
          >
            <X aria-hidden="true" />
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}
