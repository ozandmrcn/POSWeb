/*
 * New service request or order for approval. An order names a table, or is a
 * take-away or counter order; accepting it puts the lines on the bill, so no
 * bill is chosen here. Only products and quantities are sent, never prices.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { HandPlatter, Plus, Trash2 } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { createReplayGuard } from "@/lib/api/replay-guard";
import type { Product } from "@/lib/api/types";
import { useCreateTableRequest } from "../hooks/use-create-table-request";
import { requestErrorKey } from "../request-errors";
import type { CreateTableRequestInput, TableRequestType } from "../types";

type Target = "TABLE" | "TAKEAWAY" | "COUNTER";

const FIELD =
  "mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base";

export function RequestCreateForm({
  businessId,
  tables,
  products,
}: {
  businessId: string | null;
  tables: { id: string; name: string }[];
  products: Pick<Product, "id" | "name">[];
}) {
  const t = useTranslations("RequestsPage");
  const createRequest = useCreateTableRequest({ businessId });
  const [attempt] = useState(createReplayGuard);
  const [type, setType] = useState<TableRequestType>("SERVICE");
  const [target, setTarget] = useState<Target>("TABLE");
  const [tableId, setTableId] = useState("");
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [lines, setLines] = useState<{ productId: string; quantity: number }[]>(
    [],
  );
  const [error, setError] = useState<string | null>(null);
  const ordering = type === "ADD_ITEMS";
  const onTable = !ordering || target === "TABLE";

  const addLine = () => {
    const count = Number(quantity);
    if (!productId || !Number.isInteger(count) || count < 1 || count > 1000) {
      setError(t("itemValidation"));
      return;
    }
    setError(null);
    setLines((current) => [...current, { productId, quantity: count }]);
    setProductId("");
    setQuantity("1");
  };

  const submit = async () => {
    const text = note.trim();
    if (onTable && !tableId) return setError(t("chooseTableError"));
    if (!ordering && !text) return setError(t("createValidation"));
    if (ordering && lines.length === 0) return setError(t("linesRequired"));
    setError(null);
    const input: CreateTableRequestInput = {
      type,
      ...(onTable
        ? { tableId }
        : {
            billType: target as "TAKEAWAY" | "COUNTER",
            ...(label.trim() && { label: label.trim() }),
          }),
      ...(text && { note: text }),
      ...(ordering && { items: lines }),
    };
    try {
      await attempt(JSON.stringify(input), undefined, (idempotencyKey) =>
        createRequest.mutateAsync({ input, idempotencyKey }),
      );
      setNote("");
      setLines([]);
      setLabel("");
    } catch (failure) {
      setError(t(requestErrorKey(failure, "createError")));
    }
  };

  const nameOf = (id: string) =>
    products.find((product) => product.id === id)?.name ?? t("unknownProduct");

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center gap-3">
        <HandPlatter aria-hidden="true" className="size-5 text-primary" />
        <div>
          <h2 className="text-xl font-semibold">{t("createTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("createBody")}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">{t("requestType")}</span>
          <select
            value={type}
            onChange={(event) =>
              setType(event.target.value as TableRequestType)
            }
            className={FIELD}
          >
            <option value="SERVICE">{t("service")}</option>
            <option value="ADD_ITEMS">{t("addItems")}</option>
          </select>
        </label>
        {ordering && (
          <label className="block">
            <span className="text-sm font-medium">{t("orderFor")}</span>
            <select
              value={target}
              onChange={(event) => setTarget(event.target.value as Target)}
              className={FIELD}
            >
              <option value="TABLE">{t("table")}</option>
              <option value="TAKEAWAY">{t("takeaway")}</option>
              <option value="COUNTER">{t("counter")}</option>
            </select>
          </label>
        )}
        {onTable ? (
          <label className="block">
            <span className="text-sm font-medium">{t("table")}</span>
            <select
              value={tableId}
              onChange={(event) => setTableId(event.target.value)}
              className={FIELD}
            >
              <option value="">{t("chooseTable")}</option>
              {tables.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="block">
            <span className="text-sm font-medium">{t("customerLabel")}</span>
            <input
              value={label}
              maxLength={100}
              onChange={(event) => setLabel(event.target.value)}
              className={FIELD}
            />
          </label>
        )}
        {ordering && (
          <div className="grid gap-2 md:col-span-2">
            <div className="flex flex-wrap items-end gap-2">
              <label className="block min-w-0 flex-1 basis-48">
                <span className="text-sm font-medium">{t("product")}</span>
                <select
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                  className={FIELD}
                >
                  <option value="">{t("chooseProduct")}</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block w-24">
                <span className="text-sm font-medium">{t("quantity")}</span>
                <input
                  inputMode="numeric"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className={FIELD}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="min-h-12"
                onClick={addLine}
              >
                <Plus aria-hidden="true" />
                {t("addLine")}
              </Button>
            </div>
            <ul className="grid gap-2">
              {lines.map((line, index) => (
                <li
                  key={`${line.productId}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border px-3 py-1"
                >
                  <span className="min-w-0 text-base break-words">
                    {line.quantity}× {nameOf(line.productId)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label={t("removeLine", {
                      name: nameOf(line.productId),
                    })}
                    onClick={() =>
                      setLines((current) =>
                        current.filter((_, at) => at !== index),
                      )
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <label className="block md:col-span-2">
          <span className="text-sm font-medium">{t("note")}</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            className="mt-1 min-h-24 w-full rounded-2xl border bg-background px-3 py-3 text-base"
          />
        </label>
      </div>
      {error && <Banner variant="error" title={error} className="mt-3" />}
      <Button
        type="button"
        size="lg"
        className="mt-4"
        onClick={() => void submit()}
        disabled={createRequest.isPending}
      >
        {createRequest.isPending ? t("creating") : t("create")}
      </Button>
    </section>
  );
}
