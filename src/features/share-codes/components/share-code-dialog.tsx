/*
 * One dialog for shareable codes (Web PLAN 27): make a code and copy it, or
 * paste one, look at what it holds and import it.
 *
 * The preview takes the whole screen and draws the list as it would be after
 * the import, like the floor: what is there now, what would be added and what
 * already exists. The counts follow the chosen options. Rows whose table area or station is missing can only be
 * imported by creating it too. Editing the code drops the preview, and one
 * intent keeps one Idempotency-Key, so a retry never imports twice.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Check, Copy } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, createIdempotencyKey } from "@/lib/api/client";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import type {
  ShareCodeImportRequest,
  ShareCodePreviewItem,
} from "@/lib/api/types";
import { floorGridClassName } from "@/features/tables/components/table-group-card";
import { cn } from "@/lib/utils";
import { useExportShareCode } from "../hooks/use-export-share-code";
import {
  useImportShareCode,
  type ShareCodeHookOptions,
} from "../hooks/use-import-share-code";
import { usePreviewShareCode } from "../hooks/use-preview-share-code";

/* One list the screen can share. */
export interface ShareTarget {
  kind: ShareCodeImportRequest["expectedKind"];
  label: string;
  /** Limits the code to these rows; everything when left out. */
  ids?: string[];
  /** What the code will hold, in words. */
  summary: string;
  /** Names already on the screen, drawn under the preview. */
  existing: readonly string[];
  invalidateKeys: readonly unknown[];
}

interface ShareCodeDialogProps extends ShareCodeHookOptions {
  title: string;
  targets: ShareTarget[];
  /** `SHARE_CODES_CREATE`; the list itself was already readable. */
  canExport: boolean;
  /** `SHARE_CODES_IMPORT` and the right to write the list. */
  canImport: boolean;
  onClose: () => void;
}

type Strategy = ShareCodeImportRequest["conflictStrategy"];

const ERROR_KEYS: Partial<Record<string, string>> = {
  INVALID_SHARE_CODE: "errors.invalid",
  SHARE_CODE_KIND_MISMATCH: "errors.kind",
  FORBIDDEN: "errors.forbidden",
  ACCESS_READ_ONLY: "errors.readOnly",
};

type TileState = "current" | "exists" | "create" | "missing";

const TILES: Record<TileState, { key: string | null; className: string }> = {
  current: { key: null, className: "bg-card" },
  exists: {
    key: "actions.exists",
    className: "border-border bg-muted/60 text-muted-foreground",
  },
  create: {
    key: "actions.create",
    className: "border-status-free bg-status-free/10",
  },
  missing: {
    key: "actions.missingParent",
    className: "border-status-occupied bg-status-occupied/10",
  },
};

/*
 * The screen after the import: today's names first, marked where the code
 * carries the same one, then what would be added.
 */
export function previewTiles(
  existing: readonly string[],
  items: readonly ShareCodePreviewItem[],
  strategy: Strategy,
): { name: string; state: TileState }[] {
  const tiles = existing.map((name) => ({
    name,
    state: "current" as TileState,
  }));
  const added: { name: string; state: TileState }[] = [];
  for (const item of items) {
    if (item.action === "SKIP_EXISTING") {
      const match = tiles.find(
        (tile) => tile.name === item.name && tile.state === "current",
      );
      if (match) match.state = "exists";
      else added.push({ name: item.name, state: "exists" });
      if (strategy === "CREATE_ALL") {
        added.push({ name: item.name, state: "create" });
      }
      continue;
    }
    added.push({
      name: item.name,
      state: item.action === "CREATE" ? "create" : "missing",
    });
  }
  return [...tiles, ...added];
}

const FIELD_CLASS =
  "w-full rounded-xl border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Segments<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-muted p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "min-h-11 rounded-xl px-2 text-base font-medium focus-visible:outline-2 focus-visible:outline-ring",
            option.value === value
              ? "bg-card shadow-sm"
              : "text-muted-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ShareCodeDialog({
  title,
  targets,
  canExport,
  canImport,
  onClose,
  ...options
}: ShareCodeDialogProps) {
  const t = useTranslations("ShareCodes");
  const [chosenTab, setTab] = useState<"create" | "paste">("create");
  // With one permission only, its tab is the whole dialog.
  const tab = !canExport ? "paste" : canImport ? chosenTab : "create";
  const [kind, setKind] = useState(targets[0]!.kind);
  const target = targets.find((item) => item.kind === kind) ?? targets[0]!;
  const [previewing, setPreviewing] = useState(false);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("closeAction")}
        className={cn(
          "grid-cols-[minmax(0,1fr)] overflow-y-auto",
          previewing
            ? "inset-0 h-dvh max-h-dvh content-start rounded-none bg-background pt-[max(1rem,env(safe-area-inset-top,0px))] pb-0 sm:max-w-none md:inset-0 md:h-dvh md:max-h-dvh md:max-w-none md:translate-x-0 md:translate-y-0 md:rounded-none"
            : "max-h-[90dvh] sm:max-w-lg",
        )}
      >
        <DialogHeader>
          <DialogTitle className="pr-10 text-lg">
            {previewing ? `${t("previewTitle")}: ${target.label}` : title}
          </DialogTitle>
          <DialogDescription>
            {previewing ? t("previewBody") : t("dialogBody")}
          </DialogDescription>
        </DialogHeader>
        {canExport && canImport && !previewing && (
          <Segments
            value={tab}
            onChange={setTab}
            options={[
              { value: "create", label: t("createTab") },
              { value: "paste", label: t("importTitle") },
            ]}
          />
        )}
        {targets.length > 1 && !previewing && (
          <Segments
            value={kind}
            onChange={setKind}
            options={targets.map((item) => ({
              value: item.kind,
              label: item.label,
            }))}
          />
        )}
        {/* Keyed, so a code or a preview never carries over to another list. */}
        {tab === "create" ? (
          <CreatePanel key={kind} target={target} options={options} />
        ) : (
          <PastePanel
            key={kind}
            target={target}
            options={options}
            onDone={onClose}
            onPreviewing={setPreviewing}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreatePanel({
  target,
  options,
}: {
  target: ShareTarget;
  options: ShareCodeHookOptions;
}) {
  const t = useTranslations("ShareCodes");
  const exportCode = useExportShareCode(options);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const empty = target.ids?.length === 0;

  const create = async () => {
    setError(null);
    setCopied(false);
    try {
      const result = await exportCode.mutateAsync({
        kind: target.kind,
        ids: target.ids,
      });
      setCode(result.code);
    } catch {
      setError(t("exportError"));
    }
  };

  // Copying has its own press: after waiting for the server a phone browser no
  // longer counts the first one and refuses the clipboard.
  const copy = async () => {
    if (!code) return;
    try {
      await copyTextToClipboard(code);
      setCopied(true);
    } catch {
      setError(t("copyError"));
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-base">{target.summary}</p>
      {code ? (
        <>
          <textarea
            readOnly
            rows={4}
            value={code}
            aria-label={t("codeLabel")}
            onFocus={(event) => event.target.select()}
            className={cn(FIELD_CLASS, "py-2 font-mono break-all")}
          />
          <Button
            type="button"
            size="lg"
            className="min-h-12 w-full"
            onClick={() => void copy()}
          >
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            {copied ? t("copied") : t("exportAction")}
          </Button>
        </>
      ) : (
        <Button
          type="button"
          size="lg"
          className="min-h-12 w-full"
          disabled={empty || exportCode.isPending}
          onClick={() => void create()}
        >
          {exportCode.isPending ? t("exporting") : t("createAction")}
        </Button>
      )}
      {error && <Banner variant="error" title={error} />}
    </div>
  );
}

function PastePanel({
  target,
  options,
  onDone,
  onPreviewing,
}: {
  target: ShareTarget;
  options: ShareCodeHookOptions;
  onDone: () => void;
  onPreviewing: (previewing: boolean) => void;
}) {
  const t = useTranslations("ShareCodes");
  const preview = usePreviewShareCode(options);
  const importCode = useImportShareCode(options, target.invalidateKeys);

  const [code, setCode] = useState("");
  const [conflictStrategy, setStrategy] = useState<Strategy>("SKIP_EXISTING");
  const [createMissingParents, setCreateMissingParents] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intent = useRef<{ body: string; key: string } | null>(null);

  const items = preview.data?.items ?? [];
  const count = (action: ShareCodePreviewItem["action"]) =>
    items.filter((item) => item.action === action).length;
  const existing = count("SKIP_EXISTING");
  const orphans = count("MISSING_PARENT");
  const skipped = conflictStrategy === "SKIP_EXISTING" ? existing : 0;
  const created = items.length - skipped;
  const blocked = orphans > 0 && !createMissingParents;
  const previewed = Boolean(preview.data);
  useEffect(() => {
    onPreviewing(previewed);
  }, [previewed, onPreviewing]);

  const fail = (failure: unknown, fallback: string) => {
    const known =
      failure instanceof ApiError ? ERROR_KEYS[failure.code] : undefined;
    setError(t(known ?? fallback));
  };

  const handlePreview = async () => {
    setError(null);
    try {
      await preview.mutateAsync({
        expectedKind: target.kind,
        code: code.trim(),
      });
    } catch (failure) {
      fail(failure, "previewError");
    }
  };

  const handleImport = async () => {
    setError(null);
    const input: ShareCodeImportRequest = {
      expectedKind: target.kind,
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
      onDone();
    } catch (failure) {
      fail(failure, "importError");
    }
  };

  if (!preview.data) {
    return (
      <div className="min-w-0 space-y-3">
        <textarea
          value={code}
          aria-label={t("codeLabel")}
          onChange={(event) => {
            setCode(event.target.value);
            setError(null);
          }}
          rows={3}
          className={cn(FIELD_CLASS, "py-2 font-mono break-all")}
          placeholder={t("codePlaceholder")}
        />
        <Button
          type="button"
          size="lg"
          className="min-h-12 w-full"
          onClick={() => void handlePreview()}
          disabled={preview.isPending || code.trim().length === 0}
        >
          {preview.isPending ? t("previewing") : t("previewAction")}
        </Button>
        {error && <Banner variant="error" title={error} />}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 space-y-3">
      <p className="text-base font-medium">
        {t("previewCounts", { created, skipped })}
      </p>

      {existing > 0 && (
        <label className="block max-w-sm text-sm font-medium">
          {t("conflictStrategyLabel")}
          <select
            value={conflictStrategy}
            onChange={(event) => setStrategy(event.target.value as Strategy)}
            className={cn(FIELD_CLASS, "mt-1 min-h-11")}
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
          <label className="flex min-h-11 items-center gap-2 text-base">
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

      <ul className={floorGridClassName}>
        {previewTiles(target.existing, items, conflictStrategy).map(
          (tile, index) => {
            const style = TILES[tile.state];
            return (
              <li
                key={`${tile.name}-${index}`}
                className={cn(
                  "flex min-w-0 flex-col items-center justify-center gap-2 rounded-3xl border-2 p-3 text-center shadow-sm",
                  style.className,
                )}
              >
                <span className="line-clamp-3 max-w-full font-heading text-xl leading-tight font-semibold break-words">
                  {tile.name}
                </span>
                {style.key && (
                  <span className="rounded-full border bg-background px-3 py-1 text-sm">
                    {t(style.key)}
                  </span>
                )}
              </li>
            );
          },
        )}
      </ul>

      {/* Sticks to the bottom, within reach of the thumb on a long list. */}
      <div className="sticky bottom-0 -mx-4 space-y-2 border-t bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
        {error && <Banner variant="error" title={error} />}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="min-h-12"
            onClick={() => {
              setError(null);
              preview.reset();
            }}
          >
            <ArrowLeft aria-hidden="true" />
            {t("backAction")}
          </Button>
          <Button
            type="button"
            size="lg"
            className="min-h-12"
            onClick={() => void handleImport()}
            disabled={importCode.isPending || blocked || created === 0}
          >
            {importCode.isPending ? t("importing") : t("importAction")}
          </Button>
        </div>
      </div>
    </div>
  );
}
