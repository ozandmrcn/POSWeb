/*
 * Read-only phone list in the staff workspace, for `STAFF_PHONES_READ`, and
 * one's own editable number.
 */
"use client";

import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { useSessionState } from "@/lib/session/use-session-state";
import { useStaffPhones } from "../hooks/phone-hooks";
import { PhoneField } from "./phone-field";

export function StaffPhonesList() {
  const t = useTranslations("StaffPhones");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const allowed = mayUser(me.data, "STAFF_PHONES_READ");
  const phones = useStaffPhones({ businessId, enabled: allowed });
  if (!allowed) return null;

  return (
    <section
      aria-labelledby="staff-phones-title"
      className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <h2 id="staff-phones-title" className="text-2xl font-semibold">
        {t("title")}
      </h2>
      {phones.isError && <Banner variant="error" title={t("loadError")} />}
      <ul className="mt-2 divide-y">
        {(phones.data?.data ?? []).map((member) => (
          <li
            key={member.id}
            className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-1"
          >
            <span className="min-w-0 text-base break-words">{member.name}</span>
            <PhoneField
              businessId={businessId}
              memberId={member.id}
              name={member.name}
              phone={member.phone}
              editable={false}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
