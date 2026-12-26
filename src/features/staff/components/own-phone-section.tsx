/* One's own number on the profile screen (staff members only). */
"use client";

import { useTranslations } from "next-intl";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useOwnPhone } from "../hooks/phone-hooks";
import { PhoneField } from "./phone-field";

export function OwnPhoneSection() {
  const t = useTranslations("StaffPhones");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const staff = Boolean(me.data?.userRole) && me.data?.userRole !== "OWNER";
  const own = useOwnPhone({ businessId, enabled: staff });
  if (!staff || !own.data) return null;

  return (
    <section
      aria-labelledby="own-phone-title"
      className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6"
    >
      <h2 id="own-phone-title" className="text-xl font-semibold">
        {t("ownTitle")}
      </h2>
      <p className="mt-1 mb-2 text-base text-muted-foreground">
        {t("ownBody")}
      </p>
      <PhoneField
        businessId={businessId}
        memberId="me"
        name={t("ownTitle")}
        phone={own.data.phone}
        editable
      />
    </section>
  );
}
