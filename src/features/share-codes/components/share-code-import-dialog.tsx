/*
 * Shareable code import dialog (Web PLAN 27.2): paste, preview, then import.
 *
 * The preview lists what each row would do; the counts shown follow the chosen
 * options. Rows whose table area or station is missing can only be imported by
 * creating it too. Editing the code drops the preview, and one intent keeps one
 * Idempotency-Key, so a retry never imports twice.
 */
"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, createIdempotencyKey } from "@/lib/api/client";
import type { ShareCodeImportRequest } from "@/lib/api/types";
import { usePreviewShareCode } from "../hooks/use-preview-share-code";
import {
  useImportShareCode,
  type ShareCodeHookOptions,
} from "../hooks/use-import-share-code";

interface ShareCodeImportDialogProps extends ShareCodeHookOptions {
  expectedKind: ShareCodeImportRequest["expectedKind"];
  invalidateKeys?: readonly unknown[];
  onClose: () => void;
}

type Strategy = ShareCodeImportRequest["conflictStrategy"];

const ERROR_KEYS: Partial<Record<string, string>> = {
  INVALID_SHARE_CODE: "errors.invalid",
  SHARE_CODE_KIND_MISMATCH: "errors.kind",
  FORBIDDEN: "errors.forbidden",
  ACCESS_READ_ONLY: "errors.readOnly",
};

const ACTION_KEYS = {
  CREATE: "actions.create",
  SKIP_EXISTING: "actions.exists",
  MISSING_PARENT: "actions.missingParent",
} as const;

const SELECT_CLASS =
  "mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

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
  const [conflictStrategy, setStrategy] = useState<Strategy>("SKIP_EXISTING");
  const [createMissingParents, setCreateMissingParents] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intent = useRef<{ body: string; key: string } | null>(null);

  const items = preview.data?.items ?? [];
  const count = (action: keyof typeof ACTION_KEYS) =>
    items.filter((item) => item.action === action).length;
  const existing = count("SKIP_EXISTING");
  const orphans = count("MISSING_PARENT");
  const skipped = conflictStrategy === "SKIP_EXISTING" ? existing : 0;
  const created = items.length - skipped;
  const blocked = orphans > 0 && !createMissingParents;

  const fail = (failure: unknown, fallback: string) => {
    const known =
      failure instanceof ApiError ? ERROR_KEYS[failure.code] : undefined;
    setError(t(known ?? fallback));
  };

  const handlePreview = async () => {
    setError(null);
    try {
      await preview.mutateAsync({ expectedKind, code: code.trim() });
    } catch (failure) {
      fail(failure, "previewError");
    }
  };

  const handleImport = async () => {
    setError(null);
    const input: ShareCodeImportRequest = {
      expectedKind,
      code: code.trim(),
      conflictStrategy,
      createMissingParents,
    };
    const body = JSON.stringify(input);
    if (intent.current?.body !== body) {
      intent.current = { body, key: createIdempotencyKey() };
    }
    try {
      await importCode.mutateAsync({
        input,
        idempotencyKey: intent.current.key,
      });
      onClose();
    } catch (failure) {
      fail(failure, "importError");
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("cancelAction")}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>{t("importTitle")}</DialogTitle>
        </DialogHeader>

        <label className="block min-w-0 text-sm font-medium">
          {t("codeLabel")}
          <textarea
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setError(null);
              preview.reset();
            }}
            rows={4}
            className="mt-1 w-full rounded-xl border bg-background px-3 py-2 font-mono text-base break-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            placeholder={t("codePlaceholder")}
          />
        </label>

        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={handlePreview}
          disabled={preview.isPending || code.trim().length === 0}
        >
          {preview.isPending ? t("previewing") : t("previewAction")}
        </Button>

        {error && <Banner variant="error" title={error} />}

        {preview.data && (
          <div className="min-w-0 space-y-3 rounded-2xl border bg-muted/30 p-3">
            <p className="text-sm font-medium">
              {t("previewCounts", { created, skipped })}
            </p>
            <ul className="max-h-40 overflow-y-auto text-sm">
              {items.map((item, index) => (
                <li
                  key={`${item.name}-${index}`}
                  className="flex justify-between gap-3 py-1"
                >
                  <span className="min-w-0 break-words">{item.name}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {t(ACTION_KEYS[item.action])}
                  </span>
                </li>
              ))}
            </ul>

            {existing > 0 && (
              <label className="block text-sm font-medium">
                {t("conflictStrategyLabel")}
                <select
                  value={conflictStrategy}
                  onChange={(event) =>
                    setStrategy(event.target.value as Strategy)
                  }
                  className={SELECT_CLASS}
                >
                  <option value="SKIP_EXISTING">{t("skipExisting")}</option>
                  <option value="CREATE_ALL">{t("createAll")}</option>
                </select>
              </label>
            )}

            {orphans > 0 && (
              <>
                <p className="text-sm text-muted-foreground">
                  {t("missingParents", { count: orphans })}
                </p>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={createMissingParents}
                    onChange={(event) =>
                      setCreateMissingParents(event.target.checked)
                    }
                    className="size-5"
                  />
                  {t("createMissingParents")}
                </label>
              </>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="min-h-11"
            onClick={handleImport}
            disabled={
              importCode.isPending || !preview.data || blocked || created === 0
            }
          >
            {importCode.isPending ? t("importing") : t("importAction")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onClose}
          >
            {t("cancelAction")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
