/*
 * Products from a file (backend Phase 39). The server reads CSV and XLSX;
 * the browser only sends the file, the choices and, on import, one key.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export const IMPORT_COLUMNS = [
  "name",
  "category",
  "price",
  "vat",
  "barcode",
  "description",
  "ingredients",
  "allergens",
  "badges",
  "active",
] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;

export interface ImportRow {
  row: number;
  name: string;
  action: "CREATE" | "UPDATE" | "SKIP" | "ERROR";
  unitPriceKurus: number | null;
  errors: { column: ImportColumn; code: string }[];
}

export interface ImportAnswer {
  summary: { create: number; update: number; skip: number; error: number };
  newCategories: string[];
  rows: ImportRow[];
  /** Preview only: the file's headers and the column each one was read as. */
  headers?: string[];
  mapping?: Partial<Record<ImportColumn, string | null>>;
}

export interface ImportInput {
  file: File;
  onExisting: "SKIP" | "UPDATE";
  mapping?: Partial<Record<ImportColumn, string | null>>;
}

interface Options {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}

function context({ client, manager = defaultSession }: Options) {
  return { manager, client: client ?? createAuthenticatedClient(manager) };
}

function form({ file, onExisting, mapping }: ImportInput): FormData {
  const body = new FormData();
  body.append("file", file);
  body.append("onExisting", onExisting);
  if (mapping && Object.keys(mapping).length > 0) {
    body.append("mapping", JSON.stringify(mapping));
  }
  return body;
}

export function usePreviewImport(options: Options) {
  const { manager, client } = context(options);
  return useMutation({
    mutationFn: (input: ImportInput) =>
      manager.withSessionRetry(
        () =>
          client.post<ImportAnswer>("/v1/products/import/preview", form(input)),
        { method: "POST" },
      ),
  });
}

export function useApplyImport(options: Options) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      idempotencyKey,
      ...input
    }: ImportInput & { idempotencyKey: string }) =>
      manager.withSessionRetry(
        () =>
          client.post<ImportAnswer>("/v1/products/import", form(input), {
            idempotencyKey,
          }),
        { method: "POST", idempotencyKey },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: menuKeys.all(options.businessId),
      }),
  });
}

/** The template or the whole catalogue as CSV text. */
export function useProductFile(options: Options) {
  const { manager, client } = context(options);
  return useMutation({
    mutationFn: (file: "template" | "export") =>
      manager.withSessionRetry(
        () =>
          client.get<string>(
            file === "template"
              ? "/v1/products/import/template"
              : "/v1/products/export",
            { responseType: "text", headers: { Accept: "text/csv" } },
          ),
        { method: "GET" },
      ),
  });
}
