/*
 * The owner's guest ordering and waiter call settings on the settings screen,
 * with links to the printed table codes and the kiosks.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { SettingSwitch } from "@/components/setting-switch";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { useListQrMenus } from "@/features/qr-menus/hooks/use-list-qr-menus";
import { useListRoles } from "@/features/staff/hooks/role-hooks";
import { Link } from "@/i18n/navigation";
import { ONLINE_PAYMENTS_AVAILABLE } from "@/lib/features";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  CALL_ROLES,
  TABLE_CODE_MODES,
  useCustomerOrderSettings,
  useSaveCustomerOrderSettings,
  useSaveWaiterCallSettings,
  useWaiterCallSettings,
  type CustomerOrderSettings,
} from "../hooks";

const FIELD =
  "mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base";
const LINK =
  "inline-flex min-h-11 items-center rounded-2xl border px-4 font-medium";

export function GuestOrderingSettings() {
  const t = useTranslations("GuestOrdering");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const owner = me.data?.userRole === "OWNER";
  const writable = owner && me.data?.businessStatus === "ACTIVE";
  const orders = useCustomerOrderSettings({ businessId, enabled: owner });
  const saveOrders = useSaveCustomerOrderSettings({ businessId });
  const calls = useWaiterCallSettings({ businessId, enabled: owner });
  const saveCalls = useSaveWaiterCallSettings({ businessId });
  const menus = useListQrMenus({ businessId, enabled: owner });
  const roles = useListRoles({ businessId, enabled: owner });
  const [minutes, setMinutes] = useState<string | null>(null);

  const links = (
    <div className="flex flex-wrap gap-2">
      {mayUser(me.data, "TABLES_WRITE") && (
        <Link href="/table-codes" className={LINK}>
          {t("tableCodes")}
        </Link>
      )}
      {owner && (
        <Link href="/kiosks" className={LINK}>
          {t("kiosks")}
        </Link>
      )}
      {owner &&
        (ONLINE_PAYMENTS_AVAILABLE ? (
          <Link href="/balances" className={LINK}>
            {t("balances")}
          </Link>
        ) : (
          <span className={`${LINK} border-dashed text-muted-foreground`}>
            {t("balances")} · {t("soon")}
          </span>
        ))}
    </div>
  );
  if (!owner) return links;

  const patchOrders = (input: Partial<CustomerOrderSettings>) =>
    saveOrders.mutate(input);
  const data = orders.data;
  const call = calls.data;
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value)
      ? list.filter((entry) => entry !== value)
      : [...list, value];

  return (
    <section
      aria-labelledby="guest-ordering-title"
      className="flex min-w-0 flex-col gap-3"
    >
      <h2 id="guest-ordering-title" className="text-2xl font-semibold">
        {t("title")}
      </h2>
      {links}
      {(orders.isError || calls.isError) && (
        <Banner variant="error" title={t("loadError")} />
      )}
      {(saveOrders.isError || saveCalls.isError) && (
        <Banner variant="error" title={t("saveError")} />
      )}
      {data && (
        <>
          <label className="block text-sm font-medium">
            {t("mode")}
            <select
              value={data.tableCodeMode}
              disabled={!writable}
              onChange={(event) =>
                patchOrders({
                  tableCodeMode: event.target
                    .value as CustomerOrderSettings["tableCodeMode"],
                })
              }
              className={FIELD}
            >
              {TABLE_CODE_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {t(`modes.${mode}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {t("menu")}
            <select
              value={data.tableMenuId ?? ""}
              disabled={!writable}
              onChange={(event) =>
                patchOrders({ tableMenuId: event.target.value || null })
              }
              className={FIELD}
            >
              <option value="">{t("noMenu")}</option>
              {(menus.data?.data ?? []).map((menu) => (
                <option key={menu.id} value={menu.id}>
                  {menu.name}
                </option>
              ))}
            </select>
          </label>
          <SettingSwitch
            label={t("autoAccept")}
            description={t("autoAcceptHint")}
            checked={data.autoAcceptCustomerOrders}
            disabled={!writable}
            onChange={(value) =>
              patchOrders({ autoAcceptCustomerOrders: value })
            }
          />
          <SettingSwitch
            label={
              ONLINE_PAYMENTS_AVAILABLE
                ? t("online")
                : `${t("online")} · ${t("soon")}`
            }
            description={t("onlineHint")}
            checked={ONLINE_PAYMENTS_AVAILABLE && data.onlinePayments}
            disabled={!writable || !ONLINE_PAYMENTS_AVAILABLE}
            onChange={(value) => patchOrders({ onlinePayments: value })}
          />
        </>
      )}
      {call && (
        <>
          <h3 className="text-xl font-semibold">{t("callsTitle")}</h3>
          <SettingSwitch
            label={t("onPrintedMenus")}
            checked={call.onPrintedMenus}
            disabled={!writable}
            onChange={(value) => saveCalls.mutate({ onPrintedMenus: value })}
          />
          <SettingSwitch
            label={t("onKiosks")}
            checked={call.onKiosks}
            disabled={!writable}
            onChange={(value) => saveCalls.mutate({ onKiosks: value })}
          />
          <fieldset className="rounded-3xl border bg-card p-4">
            <legend className="px-1 text-base font-semibold">
              {t("whoIsCalled")}
            </legend>
            {CALL_ROLES.map((role) => (
              <label key={role} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5"
                  disabled={!writable}
                  checked={call.roles.includes(role)}
                  onChange={() =>
                    saveCalls.mutate({ roles: toggle(call.roles, role) })
                  }
                />
                {t(`roles.${role}`)}
              </label>
            ))}
            {(roles.data?.customRoles ?? []).map((role) => (
              <label key={role.id} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5"
                  disabled={!writable}
                  checked={call.customRoleIds.includes(role.id)}
                  onChange={() =>
                    saveCalls.mutate({
                      customRoleIds: toggle(call.customRoleIds, role.id),
                    })
                  }
                />
                {role.name}
              </label>
            ))}
          </fieldset>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const value = Number(minutes);
              if (Number.isInteger(value) && value >= 1 && value <= 60) {
                saveCalls.mutate({ openMinutes: value });
                setMinutes(null);
              }
            }}
          >
            <label className="block text-sm font-medium">
              {t("openMinutes")}
              <input
                type="number"
                min={1}
                max={60}
                disabled={!writable}
                value={minutes ?? call.openMinutes}
                onChange={(event) => setMinutes(event.target.value)}
                className={`${FIELD} w-32`}
              />
            </label>
            {minutes !== null && (
              <button type="submit" className={LINK}>
                {t("save")}
              </button>
            )}
          </form>
        </>
      )}
    </section>
  );
}
