/*
 * Send a notification to staff: everyone, roles or people, with a
 * confirmation that names how many will receive it, and the sent history
 * with read counts.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { Banner } from "@/components/banner";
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
import { ApiError } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  useMessageRecipients,
  useSendMessage,
  useSentMessages,
} from "../hooks/message-hooks";
import {
  BODY_MAX,
  countRecipients,
  TITLE_MAX,
  type MessageTarget,
} from "../types";

type Kind = MessageTarget["kind"];

const ROLES = ["OWNER", "MANAGER", "CASHIER", "WAITER"] as const;
const FIELD = "mt-1 w-full rounded-2xl border bg-background px-3 text-base";

export function MessagesPageContent() {
  const t = useTranslations("Messages");
  const locale = useLocale();
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const recipients = useMessageRecipients({ businessId });
  const sent = useSentMessages({ businessId });
  const send = useSendMessage({ businessId });
  const [attempt] = useState(createReplayGuard);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<Kind>("ALL");
  const [chosen, setChosen] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [sentCount, setSentCount] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const readOnly = me.data?.businessStatus !== "ACTIVE";

  const target: MessageTarget =
    kind === "ALL"
      ? { kind }
      : kind === "ROLES"
        ? { kind, roles: chosen }
        : kind === "CUSTOM_ROLES"
          ? { kind, customRoleIds: chosen }
          : { kind, memberIds: chosen };
  const count = recipients.data ? countRecipients(recipients.data, target) : 0;
  const options =
    kind === "ROLES"
      ? ROLES.map((role) => ({ id: role as string, name: t(`roles.${role}`) }))
      : kind === "CUSTOM_ROLES"
        ? (recipients.data?.customRoles ?? [])
        : kind === "MEMBERS"
          ? (recipients.data?.members ?? [])
          : [];

  const review = () => {
    setSentCount(null);
    if (!title.trim() || !body.trim()) return setFormError(t("required"));
    if (count === 0) return setFormError(t("nobody"));
    setFormError(null);
    send.reset();
    setConfirming(true);
  };

  const confirm = async () => {
    const input = { title: title.trim(), body: body.trim(), target };
    try {
      const result = await attempt(
        JSON.stringify(input),
        undefined,
        (idempotencyKey) => send.mutateAsync({ input, idempotencyKey }),
      );
      setSentCount(result.recipientCount);
      setConfirming(false);
      setTitle("");
      setBody("");
      setChosen([]);
    } catch {
      // The dialog stays open with the reason.
    }
  };

  const errorText = (error: unknown) =>
    t(
      error instanceof ApiError && error.code === "RATE_LIMITED"
        ? "rateLimited"
        : error instanceof ApiError && error.status === 403
          ? "denied"
          : "error",
    );

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>

      <section className="grid gap-3 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
        <label className="block text-sm font-medium">
          {t("subject")}
          <input
            value={title}
            maxLength={TITLE_MAX}
            onChange={(event) => setTitle(event.target.value)}
            className={`${FIELD} min-h-12`}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("body")}
          <textarea
            value={body}
            maxLength={BODY_MAX}
            rows={3}
            onChange={(event) => setBody(event.target.value)}
            className={`${FIELD} py-3`}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("to")}
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as Kind);
              setChosen([]);
            }}
            className={`${FIELD} min-h-12`}
          >
            {(["ALL", "ROLES", "CUSTOM_ROLES", "MEMBERS"] as const).map(
              (value) => (
                <option key={value} value={value}>
                  {t(`targets.${value}`)}
                </option>
              ),
            )}
          </select>
        </label>
        {options.length > 0 && (
          <fieldset className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            <legend className="sr-only">{t("to")}</legend>
            {options.map((option) => (
              <label
                key={option.id}
                className="flex min-h-11 items-center gap-3 rounded-xl border px-3 text-base"
              >
                <input
                  type="checkbox"
                  className="size-5"
                  checked={chosen.includes(option.id)}
                  onChange={() =>
                    setChosen((current) =>
                      current.includes(option.id)
                        ? current.filter((id) => id !== option.id)
                        : [...current, option.id],
                    )
                  }
                />
                <span className="min-w-0 break-words">{option.name}</span>
              </label>
            ))}
          </fieldset>
        )}
        {formError && <Banner variant="error" title={formError} />}
        {sentCount !== null && (
          <Banner variant="success" title={t("sent", { count: sentCount })} />
        )}
        <Button
          type="button"
          size="lg"
          className="min-h-12"
          disabled={readOnly || !recipients.data}
          onClick={review}
        >
          <Send aria-hidden="true" />
          {t("review")}
        </Button>
      </section>

      <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="text-xl font-semibold">{t("history")}</h2>
        {sent.isError && <Banner variant="error" title={t("error")} />}
        {sent.data?.length === 0 && (
          <p className="mt-2 text-base text-muted-foreground">{t("empty")}</p>
        )}
        <ul className="mt-2 divide-y">
          {(sent.data ?? []).map((message) => (
            <li key={message.id} className="py-3">
              <p className="font-semibold break-words">{message.title}</p>
              <p className="text-base break-words">{message.body}</p>
              <p className="text-sm text-muted-foreground">
                {new Intl.DateTimeFormat(locale, {
                  dateStyle: "short",
                  timeStyle: "short",
                }).format(new Date(message.createdAt))}
                {" · "}
                {t("readCount", {
                  read: message.readCount ?? 0,
                  total: message.recipientCount,
                })}
              </p>
            </li>
          ))}
        </ul>
        {sent.hasNextPage && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => void sent.fetchNextPage()}
          >
            {t("loadMore")}
          </Button>
        )}
      </section>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent closeLabel={t("cancel")}>
          <DialogHeader>
            <DialogTitle className="pr-10">{t("confirmTitle")}</DialogTitle>
            <DialogDescription>{t("confirmBody", { count })}</DialogDescription>
          </DialogHeader>
          {send.isError && (
            <Banner variant="error" title={errorText(send.error)} />
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setConfirming(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={send.isPending}
              onClick={() => void confirm()}
            >
              {send.isPending ? t("sending") : t("send")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
