/* The owner's public profile shown on menus and in the directory. */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  PROFILE_FIELDS,
  usePublicProfile,
  useSavePublicProfile,
  type ProfileField,
  type PublicProfileInput,
} from "../hooks/public-profile-hooks";

export function PublicProfileSection({
  businessId,
}: {
  businessId: string | null;
}) {
  const t = useTranslations("PublicProfile");
  const profile = usePublicProfile({ businessId });
  const save = useSavePublicProfile({ businessId });
  const [edited, setEdited] = useState<PublicProfileInput | null>(null);
  if (!profile.data) return null;

  const value = (field: ProfileField) => (edited ?? profile.data)[field] ?? "";
  const all = (): PublicProfileInput => ({
    displayName: value("displayName").trim() || null,
    city: value("city").trim() || null,
    district: value("district").trim() || null,
    address: value("address").trim() || null,
    phone: value("phone").trim() || null,
  });

  return (
    <details className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <summary className="min-h-11 cursor-pointer py-2.5 text-lg font-semibold">
        {t("title")}
      </summary>
      <p className="text-base text-muted-foreground">{t("body")}</p>
      <form
        className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(all(), { onSuccess: () => setEdited(null) });
        }}
      >
        {PROFILE_FIELDS.map((field) => (
          <label key={field} className="block text-sm font-medium">
            {t(field)}
            <input
              value={value(field)}
              type={field === "phone" ? "tel" : "text"}
              maxLength={field === "address" ? 200 : 80}
              onChange={(event) =>
                setEdited({ ...all(), [field]: event.target.value })
              }
              className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
            />
          </label>
        ))}
        <Button
          type="submit"
          size="lg"
          className="min-h-12 sm:col-span-2"
          disabled={save.isPending || !edited}
        >
          {t("save")}
        </Button>
      </form>
      {save.isError && <Banner variant="error" title={t("error")} />}
      {save.isSuccess && <Banner variant="success" title={t("saved")} />}
    </details>
  );
}
