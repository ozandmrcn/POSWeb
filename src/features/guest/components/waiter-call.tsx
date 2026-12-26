/*
 * "Call the waiter": a reason, then what happened to the call. Used on the
 * table code page, the printed menu (with a table picker) and the kiosk.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bell } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createReplayGuard } from "@/lib/api/replay-guard";
import {
  useCancelCall,
  useGuestCall,
  type CallInput,
  type CallReason,
  type GuestCall,
} from "../api";
import { guestErrorKey } from "../errors";

const REASONS: CallReason[] = ["ORDER", "BILL", "OTHER"];

export function WaiterCallPanel({
  send,
  tables,
}: {
  send: (
    input: CallInput,
    tableCode: string | undefined,
    idempotencyKey: string,
  ) => Promise<GuestCall>;
  /** Printed menus ask which table. */
  tables?: { tableCode: string; name: string }[];
}) {
  const t = useTranslations("Guest");
  const [attempt] = useState(createReplayGuard);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [table, setTable] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [callCode, setCallCode] = useState<string | null>(null);
  const call = useGuestCall(callCode);
  const cancel = useCancelCall();
  const status = call.data?.status;
  const active = status === "WAITING" || status === "TAKEN";

  const submit = async (reason: CallReason) => {
    if (tables && !table) return setError(t("call.pickTable"));
    const input: CallInput = {
      reason,
      ...(reason === "OTHER" && note.trim() && { note: note.trim() }),
    };
    setSending(true);
    setError(null);
    try {
      const result = await attempt(
        JSON.stringify([input, table]),
        undefined,
        (key) => send(input, table || undefined, key),
      );
      setCallCode(result.callCode);
      setOpen(false);
      setNote("");
    } catch (failure) {
      setError(t(`errors.${guestErrorKey(failure)}`));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {status && (
        <div role="status" className="rounded-2xl border p-3 text-base">
          <p>{t(`call.status.${status}`)}</p>
          {status === "WAITING" && callCode && (
            <Button
              type="button"
              variant="outline"
              className="mt-2 min-h-11"
              disabled={cancel.isPending}
              onClick={() =>
                cancel.mutate(callCode, { onSuccess: () => call.refetch() })
              }
            >
              {t("call.cancel")}
            </Button>
          )}
        </div>
      )}
      {!active && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="min-h-12"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Bell aria-hidden="true" />
          {t("call.open")}
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("close")}>
          <DialogHeader>
            <DialogTitle className="pr-10">{t("call.open")}</DialogTitle>
            <DialogDescription>{t("call.body")}</DialogDescription>
          </DialogHeader>
          {tables && (
            <label className="block text-sm font-medium">
              {t("call.table")}
              <select
                value={table}
                onChange={(event) => setTable(event.target.value)}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              >
                <option value="">{t("call.pickTable")}</option>
                {tables.map((entry) => (
                  <option key={entry.tableCode} value={entry.tableCode}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-sm font-medium">
            {t("call.note")}
            <input
              value={note}
              maxLength={120}
              onChange={(event) => setNote(event.target.value)}
              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
            />
          </label>
          {error && <Banner variant="error" title={error} />}
          <div className="grid gap-2">
            {REASONS.map((reason) => (
              <Button
                key={reason}
                type="button"
                size="lg"
                className="min-h-12"
                disabled={sending || (reason === "OTHER" && !note.trim())}
                onClick={() => void submit(reason)}
              >
                {t(`call.reason.${reason}`)}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
