/*
 * One phone number: a `tel:` link, and for whoever may change it an inline
 * form. The server normalizes the number and decides whether it is valid.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { useUpdatePhone } from "../hooks/phone-hooks";

export function PhoneField({
  businessId,
  memberId,
  name,
  phone,
  editable,
}: {
  businessId: string | null;
  /** A staff member id, or "me". */
  memberId: string;
  name: string;
  phone: string | null;
  editable: boolean;
}) {
  const t = useTranslations("StaffPhones");
  const update = useUpdatePhone({ businessId });
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null) {
    return (
      <span className="inline-flex min-w-0 flex-wrap items-center gap-2">
        {phone ? (
          <a
            href={`tel:${phone}`}
            className="inline-flex min-h-11 items-center gap-2 font-medium break-all text-primary underline underline-offset-4"
          >
            <Phone aria-hidden="true" className="size-4" />
            {phone}
          </a>
        ) : (
          <span className="text-muted-foreground">{t("none")}</span>
        )}
        {editable && (
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label={t("edit", { name })}
            onClick={() => {
              update.reset();
              setDraft(phone ?? "");
            }}
          >
            <Pencil aria-hidden="true" />
          </Button>
        )}
      </span>
    );
  }

  return (
    <form
      className="flex min-w-0 flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        update.mutate(
          { memberId, phone: draft.trim() || null },
          { onSuccess: () => setDraft(null) },
        );
      }}
    >
      <input
        type="tel"
        autoComplete={memberId === "me" ? "tel" : "off"}
        maxLength={32}
        value={draft}
        aria-label={t("numberOf", { name })}
        onChange={(event) => setDraft(event.target.value)}
        className="min-h-11 w-44 min-w-0 rounded-xl border bg-background px-3 text-base"
      />
      <Button type="submit" className="min-h-11" disabled={update.isPending}>
        {t("save")}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => setDraft(null)}
      >
        {t("cancel")}
      </Button>
      {update.isError && (
        <span role="alert" className="w-full text-sm text-destructive">
          {t(
            update.error instanceof ApiError &&
              update.error.code === "INVALID_PHONE"
              ? "invalid"
              : "error",
          )}
        </span>
      )}
    </form>
  );
}
