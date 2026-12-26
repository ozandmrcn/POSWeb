/*
 * Printed table codes: create the missing ones, print, block, replace or
 * remove. Replacing or removing kills the printed code, so both ask first.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Printer } from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { QrCode } from "@/components/qr-code";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMe } from "@/features/auth/hooks/use-me";
import { createReplayGuard } from "@/lib/api/replay-guard";
import { useSessionState } from "@/lib/session/use-session-state";
import { useTableCodeAction, useTableCodes, type TableCode } from "../hooks";

export function TableCodesPageContent() {
  const t = useTranslations("TableCodes");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const codes = useTableCodes({ businessId });
  const action = useTableCodeAction({ businessId });
  const [attempt] = useState(createReplayGuard);
  const [ask, setAsk] = useState<{
    kind: "replace" | "remove";
    code: TableCode;
  } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [origin, setOrigin] = useState("");
  // The server's address wins; without one the codes point at this site.
  useEffect(() => {
    queueMicrotask(() => setOrigin(window.location.origin));
  }, []);

  if (!codes.data && !codes.isError)
    return <PosOsLoader label={t("loading")} />;

  const confirm = async () => {
    if (!ask) return;
    const tableId = ask.code.tableId;
    if (ask.kind === "remove") {
      action.mutate({ kind: "remove", tableId });
    } else {
      await attempt(tableId, undefined, (idempotencyKey) =>
        action.mutateAsync({ kind: "replace", tableId, idempotencyKey }),
      ).catch(() => {});
    }
    setAsk(null);
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <h1 className="text-3xl font-semibold print:hidden">{t("title")}</h1>
      <p className="text-base text-muted-foreground print:hidden">
        {t("body")}
      </p>
      {(codes.isError || action.isError) && (
        <Banner variant="error" title={t("error")} />
      )}
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button
          type="button"
          size="lg"
          className="min-h-12"
          disabled={action.isPending}
          onClick={() => action.mutate({ kind: "create" })}
        >
          {t("create")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="min-h-12"
          onClick={() => window.print()}
        >
          <Printer aria-hidden="true" />
          {t("print")}
        </Button>
      </div>
      {codes.data?.data.length === 0 && <p>{t("empty")}</p>}
      <div
        ref={boxRef}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3"
      >
        {codes.data?.data.map((code) => (
          <article
            key={code.tableId}
            className="min-w-0 break-inside-avoid rounded-3xl border bg-card p-4 text-center print:bg-white print:text-black"
          >
            <h2 className="text-xl font-semibold break-words">
              {code.tableName}
            </h2>
            {origin && (
              <QrCode
                value={code.url ?? `${origin}${code.path}`}
                label={t("qrAlt", { table: code.tableName })}
              />
            )}
            {code.blocked && (
              <p className="mt-2 font-semibold text-destructive">
                {t("blocked")}
              </p>
            )}
            <div className="mt-3 flex flex-wrap justify-center gap-2 print:hidden">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() =>
                  action.mutate({
                    kind: "block",
                    tableId: code.tableId,
                    blocked: !code.blocked,
                  })
                }
              >
                {code.blocked ? t("unblock") : t("block")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setAsk({ kind: "replace", code })}
              >
                {t("replace")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setAsk({ kind: "remove", code })}
              >
                {t("remove")}
              </Button>
            </div>
          </article>
        ))}
      </div>
      {ask && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setAsk(null);
          }}
        >
          <DialogContent closeLabel={t("cancel")}>
            <DialogHeader>
              <DialogTitle className="pr-10">
                {t(`${ask.kind}Title`, { table: ask.code.tableName })}
              </DialogTitle>
              <DialogDescription>{t("deadCode")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setAsk(null)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="min-h-11"
                onClick={() => void confirm()}
              >
                {t(ask.kind)}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </main>
  );
}
