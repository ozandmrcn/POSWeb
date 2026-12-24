/*
 * First step for someone who has an invite but did not open its link: type or
 * paste the code (or the whole link), or scan the QR code. A valid value becomes
 * the pending invite, and the page then shows the same welcome as the link does.
 */
"use client";

import { QrCode } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AuthTextField } from "@/features/auth/components/form-fields";
import { CameraBarcodeScanner } from "@/features/bills/components/camera-barcode-scanner";
import { Button } from "@/components/ui/button";
import { parseInvite, setPendingInvite } from "../pending-invite";

export function InviteCodeEntry() {
  const t = useTranslations("InviteRedeem");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const accept = (text: string, message: string) => {
    const code = parseInvite(text);
    if (code) setPendingInvite(code);
    else setError(message);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    accept(value, value.trim() ? t("codeMalformed") : t("codeInvalid"));
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex min-w-0 flex-col gap-5"
    >
      <p className="text-base text-muted-foreground">{t("subtitle")}</p>
      <AuthTextField
        label={t("code")}
        error={error ?? undefined}
        type="text"
        autoComplete="off"
        inputProps={{
          value,
          onChange: (event: { target: { value: string } }) => {
            setValue(event.target.value);
            setError(null);
          },
        }}
      />
      <div className="flex flex-col gap-3">
        <Button type="submit" size="lg">
          {t("continue")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => {
            setError(null);
            setScannerOpen(true);
          }}
        >
          <QrCode aria-hidden="true" />
          {t("scanQr")}
        </Button>
      </div>
      <CameraBarcodeScanner
        namespace="InviteScanner"
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(text) => accept(text, t("notAnInviteQr"))}
      />
    </form>
  );
}
