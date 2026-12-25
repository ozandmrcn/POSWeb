/*
 * "Copy code" button for shareable export (Web PLAN 27.2).
 *
 * Requests a code from POST /v1/share-codes/export, copies it to the clipboard
 * and shows a visible read-only code box as a fallback when the Clipboard API
 * is unavailable or denied. Success/error feedback is localized.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useExportShareCode,
  type ShareCodeHookOptions,
} from "../hooks/use-export-share-code";
import type { ShareCodeExportRequest } from "@/lib/api/types";

interface ShareCodeExportButtonProps extends ShareCodeHookOptions {
  kind: ShareCodeExportRequest["kind"];
  includeInactive?: boolean;
  ids?: string[];
  /** Names what is copied where a screen has more than one of these. */
  label?: string;
}

export function ShareCodeExportButton({
  kind,
  includeInactive,
  ids,
  label,
  ...options
}: ShareCodeExportButtonProps) {
  const t = useTranslations("ShareCodes");
  const exportCode = useExportShareCode(options);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    setError(null);
    setCopied(false);
    try {
      const result = await exportCode.mutateAsync({
        kind,
        includeInactive,
        ids,
      });
      setCode(result.code);
      try {
        await navigator.clipboard.writeText(result.code);
        setCopied(true);
      } catch {
        // clipboard denied; the read-only box below is the fallback
      }
    } catch {
      setError(t("exportError"));
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={handleExport}
        disabled={exportCode.isPending}
      >
        <Copy aria-hidden="true" className="size-4" />
        {exportCode.isPending ? t("exporting") : (label ?? t("exportAction"))}
      </Button>
      {code && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={code}
            onFocus={(event) => event.target.select()}
            className="touch-target h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            aria-label={t("codeLabel")}
          />
          {copied && (
            <span className="flex items-center gap-1 text-xs text-status-free">
              <Check aria-hidden="true" className="size-4" />
              {t("copied")}
            </span>
          )}
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
