/*
 * The owner's kiosks: pair (the secret is shown once), revoke, and the
 * address of the pickup screen.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/auth/hooks/use-me";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  useKiosks,
  usePairKiosk,
  usePickupLink,
  useRevokeKiosk,
} from "../hooks";

export function KiosksPageContent() {
  const t = useTranslations("Kiosks");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const kiosks = useKiosks({ businessId });
  const pickup = usePickupLink({ businessId });
  const pair = usePairKiosk({ businessId });
  const revoke = useRevokeKiosk({ businessId });
  const [name, setName] = useState("");

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-base text-muted-foreground">{t("body")}</p>
      {(kiosks.isError || pair.isError || revoke.isError) && (
        <Banner variant="error" title={t("error")} />
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) {
            pair.mutate(name.trim(), { onSuccess: () => setName("") });
          }
        }}
      >
        <label className="block min-w-0 flex-1 text-sm font-medium">
          {t("name")}
          <input
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
          />
        </label>
        <Button
          type="submit"
          size="lg"
          className="min-h-12"
          disabled={pair.isPending}
        >
          {t("pair")}
        </Button>
      </form>
      {pair.data && (
        <section role="status" className="rounded-3xl border bg-accent p-4">
          <p className="font-semibold">{t("once")}</p>
          {(["kioskId", "kioskSecret"] as const).map((field) => (
            <div key={field} className="mt-2">
              <p className="text-sm">{t(field)}</p>
              <p className="font-mono text-sm break-all">{pair.data[field]}</p>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => void copyTextToClipboard(pair.data[field])}
              >
                {t("copy")}
              </Button>
            </div>
          ))}
          <p className="mt-2 text-sm">{t("openOnTablet")}</p>
        </section>
      )}
      <ul className="divide-y rounded-3xl border bg-card px-4">
        {kiosks.data?.data.map((kiosk) => (
          <li
            key={kiosk.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3"
          >
            <span className="min-w-0 break-words">{kiosk.name}</span>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={revoke.isPending}
              onClick={() => revoke.mutate(kiosk.id)}
            >
              {t("revoke")}
            </Button>
          </li>
        ))}
        {kiosks.data?.data.length === 0 && (
          <li className="py-3 text-muted-foreground">{t("empty")}</li>
        )}
      </ul>
      {pickup.data && (
        <a
          href={`/pickup/${pickup.data.code}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center self-start rounded-2xl border px-4 font-medium"
        >
          {t("pickup")}
        </a>
      )}
    </main>
  );
}
