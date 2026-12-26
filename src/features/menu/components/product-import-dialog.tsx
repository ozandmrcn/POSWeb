/*
 * Import products from a CSV or Excel file: choose, check each row's result,
 * fix the column mapping, then import everything or nothing. Also downloads
 * the template and the current products.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import {
  IMPORT_COLUMNS,
  IMPORT_MAX_BYTES,
  useApplyImport,
  usePreviewImport,
  useProductFile,
  type ImportAnswer,
  type ImportColumn,
  type ImportInput,
} from "../hooks/use-product-import";

const ERROR_KEYS: Partial<Record<string, string>> = {
  IMPORT_FILE_TOO_LARGE: "tooLarge",
  UNSUPPORTED_IMPORT_FILE: "unsupported",
  VALIDATION_ERROR: "invalid",
  ACCESS_READ_ONLY: "readOnly",
};

export function ProductImportDialog({
  businessId,
  onClose,
}: {
  businessId: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("ProductImport");
  const locale = useLocale();
  const preview = usePreviewImport({ businessId });
  const apply = useApplyImport({ businessId });
  const download = useProductFile({ businessId });
  const [attempt] = useState(createReplayGuard);
  const [file, setFile] = useState<File | null>(null);
  const [onExisting, setOnExisting] = useState<"SKIP" | "UPDATE">("SKIP");
  const [mapping, setMapping] = useState<
    Partial<Record<ImportColumn, string | null>>
  >({});
  const [answer, setAnswer] = useState<ImportAnswer | null>(null);
  const [done, setDone] = useState<ImportAnswer | null>(null);
  const [tooLarge, setTooLarge] = useState(false);

  const check = (input: ImportInput) => {
    setDone(null);
    apply.reset();
    preview.mutate(input, { onSuccess: setAnswer });
  };

  const choose = (next: File | undefined) => {
    setAnswer(null);
    setMapping({});
    setTooLarge(Boolean(next && next.size > IMPORT_MAX_BYTES));
    if (!next || next.size > IMPORT_MAX_BYTES) return setFile(null);
    setFile(next);
    check({ file: next, onExisting });
  };

  const run = async () => {
    if (!file) return;
    const input = { file, onExisting, mapping };
    try {
      const result = await attempt(
        JSON.stringify([file.name, file.size, file.lastModified, input]),
        undefined,
        (idempotencyKey) => apply.mutateAsync({ ...input, idempotencyKey }),
      );
      setDone(result);
      setAnswer(null);
      setFile(null);
    } catch {
      // The reason is shown below the rows.
    }
  };

  const save = async (name: "template" | "export") => {
    const text = await download.mutateAsync(name).catch(() => null);
    if (text === null) return;
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download =
      name === "template" ? "product-template.csv" : "products.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const failure = apply.error ?? preview.error;
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "TRY",
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("close")}
        className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle className="pr-10">{t("title")}</DialogTitle>
          <DialogDescription>{t("body")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          {(["template", "export"] as const).map((name) => (
            <Button
              key={name}
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={download.isPending}
              onClick={() => void save(name)}
            >
              {t(name)}
            </Button>
          ))}
        </div>

        <label className="block text-sm font-medium">
          {t("file")}
          <input
            type="file"
            accept=".csv,.xlsx"
            className="mt-1 min-h-11 w-full text-sm"
            onChange={(event) => choose(event.target.files?.[0])}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("onExisting")}
          <select
            value={onExisting}
            onChange={(event) => {
              const next = event.target.value as "SKIP" | "UPDATE";
              setOnExisting(next);
              if (file) check({ file, onExisting: next, mapping });
            }}
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
          >
            <option value="SKIP">{t("skip")}</option>
            <option value="UPDATE">{t("update")}</option>
          </select>
        </label>

        {tooLarge && <Banner variant="error" title={t("errors.tooLarge")} />}
        {failure && (
          <Banner
            variant="error"
            title={t(
              `errors.${(failure instanceof ApiError && ERROR_KEYS[failure.code]) || "generic"}`,
            )}
          />
        )}
        {preview.isPending && <p role="status">{t("checking")}</p>}

        {file && answer?.headers && (
          <details className="rounded-2xl border p-3">
            <summary className="min-h-11 cursor-pointer py-2.5 font-medium">
              {t("columns")}
            </summary>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {IMPORT_COLUMNS.map((column) => (
                <label key={column} className="block text-sm">
                  {t(`column.${column}`)}
                  <select
                    value={
                      (column in mapping
                        ? mapping[column]
                        : answer.mapping?.[column]) ?? ""
                    }
                    onChange={(event) => {
                      const next = {
                        ...mapping,
                        [column]: event.target.value || null,
                      };
                      setMapping(next);
                      check({ file, onExisting, mapping: next });
                    }}
                    className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-base"
                  >
                    <option value="">{t("notUsed")}</option>
                    {answer.headers?.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
        )}

        {answer && (
          <>
            <p className="text-base font-medium">
              {t("summary", answer.summary)}
            </p>
            {answer.newCategories.length > 0 && (
              <p className="text-sm break-words">
                {t("newCategories", {
                  names: answer.newCategories.join(", "),
                })}
              </p>
            )}
            <ul className="max-h-64 divide-y overflow-y-auto rounded-2xl border px-3">
              {answer.rows.map((row) => (
                <li key={row.row} className="py-2 text-sm">
                  <p className="break-words">
                    <span className="font-semibold">
                      {row.row}. {row.name}
                    </span>{" "}
                    · {t(`action.${row.action}`)}
                    {row.unitPriceKurus !== null &&
                      ` · ${money.format(row.unitPriceKurus / 100)}`}
                  </p>
                  {row.errors.map((error) => (
                    <p key={error.column} className="text-destructive">
                      {t("rowError", { column: t(`column.${error.column}`) })}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
            <Button
              type="button"
              size="lg"
              className="min-h-12"
              disabled={
                !file ||
                apply.isPending ||
                answer.summary.error > 0 ||
                answer.summary.create + answer.summary.update === 0
              }
              onClick={() => void run()}
            >
              {apply.isPending ? t("importing") : t("import")}
            </Button>
          </>
        )}
        {done && <Banner variant="success" title={t("done", done.summary)} />}
      </DialogContent>
    </Dialog>
  );
}
