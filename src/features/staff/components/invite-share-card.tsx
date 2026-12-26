/*
 * What the owner hands to a new team member: the single-use code with one-tap
 * copy, the invite link, and a QR code that opens the same link on a phone.
 * The backend returns the code only once, so this card is the only place it is
 * ever shown.
 */
"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import type { StaffInvite } from "@/lib/api/types";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { buildInviteUrl } from "../pending-invite";

const COPIED_MESSAGE_MS = 2_500;
/** Drawing size only; the SVG scales to its box. */
const QR_SIZE = 480;

type CopyTarget = "code" | "link";

export function InviteShareCard({ invite }: { invite: StaffInvite }) {
  const t = useTranslations("StaffPage.inviteShare");
  const tRoles = useTranslations("StaffPage.roles");
  const locale = useLocale();
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  // Rendered only after a click, so `window` always exists here.
  const link = buildInviteUrl(window.location.origin, invite.code);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), COPIED_MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async (target: CopyTarget) => {
    setCopyFailed(false);
    try {
      await copyTextToClipboard(target === "code" ? invite.code : link);
      setCopied(target);
    } catch {
      setCopied(null);
      setCopyFailed(true);
    }
  };

  const expiresAt = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(invite.expiresAt));

  return (
    <div
      data-invite-share="true"
      className="mt-4 grid min-w-0 grid-cols-1 gap-6 rounded-2xl border bg-background p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <h3 className="text-lg font-semibold">
            {t("title", {
              role: tRoles(
                invite.role === "MANAGER"
                  ? "manager"
                  : invite.role === "CASHIER"
                    ? "cashier"
                    : "waiter",
              ),
            })}
          </h3>
          <p className="mt-1 text-base text-muted-foreground">
            {t("body", { date: expiresAt })}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium" id="invite-share-code">
            {t("codeLabel")}
          </p>
          <code
            aria-labelledby="invite-share-code"
            className="mt-1 block rounded-xl border bg-muted p-3 font-mono text-base break-all select-all"
          >
            {invite.code}
          </code>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button type="button" size="lg" onClick={() => void copy("code")}>
            {copied === "code" ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            {copied === "code" ? t("copied") : t("copyCode")}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={() => void copy("link")}
          >
            {copied === "link" ? (
              <Check aria-hidden="true" />
            ) : (
              <Link2 aria-hidden="true" />
            )}
            {copied === "link" ? t("copied") : t("copyLink")}
          </Button>
        </div>
        <p role="status" className="sr-only">
          {copied ? t("copied") : ""}
        </p>
        {copyFailed && <Banner variant="error" title={t("copyFailed")} />}
      </div>
      <InviteQrCode link={link} />
    </div>
  );
}

function InviteQrCode({ link }: { link: string }) {
  const t = useTranslations("StaffPage.inviteShare");
  const boxRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    // Same library as the camera scanner, loaded only when an invite is shown.
    import("@zxing/browser")
      .then(({ BrowserQRCodeSvgWriter }) => {
        if (!active) return;
        const svg = new BrowserQRCodeSvgWriter().write(link, QR_SIZE, QR_SIZE);
        svg.setAttribute("width", "100%");
        svg.setAttribute("height", "100%");
        svg.setAttribute("aria-hidden", "true");
        boxRef.current?.replaceChildren(svg);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [link]);

  return (
    <div className="flex min-w-0 flex-col items-center gap-3 text-center">
      <p className="text-base font-semibold">{t("orShowQr")}</p>
      {failed ? (
        <Banner variant="warning" title={t("qrFailed")} />
      ) : (
        /* Always dark on white: many phone cameras cannot read an inverted code. */
        <div
          ref={boxRef}
          role="img"
          aria-label={t("qrAlt")}
          className="aspect-square w-full max-w-60 rounded-2xl border bg-white p-1 md:w-60"
        />
      )}
      <p className="max-w-60 text-sm text-muted-foreground">{t("qrHint")}</p>
    </div>
  );
}
