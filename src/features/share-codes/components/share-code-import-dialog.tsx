/*
 * Shareable code import dialog (Web PLAN 27.2).
 *
 * Bottom sheet on phones, centered dialog from `md`. Two steps:
 * 1. Paste the code and click "Preview" to see the counts and item list.
 * 2. Choose a conflict strategy and (optionally) create missing parents,
 *    then confirm the import. The import button is disabled during the
 *    mutation or when the preview has errors.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { usePreviewShareCode } from "../hooks/use-preview-share-code";
import {
  useImportShareCode,
  type ShareCodeHookOptions,
  type ImportShareCodeVariables,
} from "../hooks/use-import-share-code";
import { createIdempotencyKey } from "@/lib/api/client";
import type { ShareCodeImportRequest } from "@/lib/api/types";

interface ShareCodeImportDialogProps extends ShareCodeHookOptions {
  expectedKind: ShareCodeImportRequest["expectedKind"];
  invalidateKeys?: readonly unknown[];
  onClose: () => void;
}

export function ShareCodeImportDialog({
  expectedKind,
  businessId,
  client,
  manager,
  invalidateKeys = [],
  onClose,
}: ShareCodeImportDialogProps) {
  const t = useTranslations("ShareCodes");
  const preview = usePreviewShareCode({ businessId, client, manager });
  const importCode = useImportShareCode(
    { businessId, client, manager },
    invalidateKeys,
  );

  const [code, setCode] = useState("");
  const [conflictStrategy, setConflictStrategy] = useState<
    "SKIP_EXISTING" | "CREATE_ALL"
  >("SKIP_EXISTING");
  const [createMissingParents, setCreateMissingParents] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handlePreview = async () => {
    setErrorMessage(null);
    try {
      await preview.mutateAsync({ expectedKind, code });
    } catch {
      setErrorMessage(t("previewError"));
    }
  };

  const handleImport = async () => {
    setErrorMessage(null);
    try {
      const input: ShareCodeImportRequest = {
        expectedKind,
        code,
        conflictStrategy,
        createMissingParents,
      };
      const variables: ImportShareCodeVariables = {
        input,
        idempotencyKey: createIdempotencyKey(),
      };
      await importCode.mutateAsync(variables);
      onClose();
    } catch {
      setErrorMessage(t("importError"));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-code-import-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border bg-card p-5 shadow-lg sm:p-6">
        <h2 id="share-code-import-title" className="text-lg font-semibold">
          {t("importTitle")}
        </h2>

        <div className="mt-4 flex flex-col gap-2">
          <label htmlFor="share-code-input" className="text-sm font-medium">
            {t("codeLabel")}
          </label>
          <textarea
            id="share-code-input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            rows={4}
            className="touch-target w-full rounded-xl border bg-background px-3 py-2 text-base font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            placeholder={t("codePlaceholder")}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handlePreview}
            disabled={preview.isPending || code.trim().length === 0}
          >
            {preview.isPending ? t("previewing") : t("previewAction")}
          </Button>
          {errorMessage && (
            <p className="text-sm text-destructive">{errorMessage}</p>
          )}
        </div>

        {preview.data && (
          <div className="mt-4 space-y-3 rounded-2xl border bg-muted/30 p-3">
            <p className="text-sm font-medium">
              {t("previewCounts", {
                created: preview.data.created,
                skipped: preview.data.skipped,
              })}
            </p>
            {preview.data.missingParents.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {t("missingParents", {
                  count: preview.data.missingParents.length,
                })}
              </p>
            )}
            <ul className="max-h-40 overflow-y-auto text-sm">
              {preview.data.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className="py-1">
                  {item.name}{" "}
                  <span className="text-muted-foreground">({item.action})</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">
                {t("conflictStrategyLabel")}
              </span>
              <select
                value={conflictStrategy}
                onChange={(event) =>
                  setConflictStrategy(
                    event.target.value as "SKIP_EXISTING" | "CREATE_ALL",
                  )
                }
                className="touch-target h-10 rounded-xl border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <option value="SKIP_EXISTING">{t("skipExisting")}</option>
                <option value="CREATE_ALL">{t("createAll")}</option>
              </select>
            </div>

            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={createMissingParents}
                onChange={(event) =>
                  setCreateMissingParents(event.target.checked)
                }
                className="size-4"
              />
              {t("createMissingParents")}
            </label>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handleImport}
            disabled={importCode.isPending || !preview.data}
          >
            {importCode.isPending ? t("importing") : t("importAction")}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("cancelAction")}
          </Button>
        </div>
      </div>
    </div>
  );
}
