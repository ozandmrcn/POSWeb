/*
 * Shared Corporate / Employee selector for login and registration (Phase 19.4,
 * D19). Plain UI preference only: never sent to the backend and never grants
 * or removes access.
 */
"use client";

import { Building2, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import type { AccountIntent } from "../role-routing";

export function AccountIntentSelector({
  value,
  onChange,
  disabled = false,
  name = "account-intent",
}: {
  value: AccountIntent;
  onChange: (next: AccountIntent) => void;
  disabled?: boolean;
  name?: string;
}) {
  const t = useTranslations("Auth.login");

  const options: {
    id: AccountIntent;
    Icon: typeof Building2;
    label: string;
    description: string;
  }[] = [
    {
      id: "corporate",
      Icon: Building2,
      label: t("intent.corporate"),
      description: t("intentDescription.corporate"),
    },
    {
      id: "employee",
      Icon: Users,
      label: t("intent.employee"),
      description: t("intentDescription.employee"),
    },
  ];

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="text-base font-medium">{t("intentLabel")}</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map(({ id, Icon, label, description }) => (
          <label
            key={id}
            className="flex min-h-14 min-w-0 cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 text-base transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              disabled={disabled}
              className="mt-1 size-4 shrink-0 accent-primary"
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-medium">
                <Icon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
                <span className="break-words">{label}</span>
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground break-words">
                {description}
              </span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{t("intentHint")}</p>
    </fieldset>
  );
}
