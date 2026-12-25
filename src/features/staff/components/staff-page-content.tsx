/*
 * Staff management workspace (Web PLAN 7.1). OWNER can list staff members
 * (including inactive), invite new staff, deactivate/reactivate members, and
 * change roles between CASHIER and WAITER. 409 conflicts for owner membership
 * and admin-blocked accounts are handled with localized messages.
 */
"use client";

import {
  Mail,
  Plus,
  Shield,
  SlidersHorizontal,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Banner } from "@/components/banner";
import { Link } from "@/i18n/navigation";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import type { ApiError } from "@/lib/api/client";
import type {
  ChangeStaffRoleRequest,
  CreateStaffInviteRequest,
  StaffInvite,
  StaffMember,
} from "@/lib/api/types";
import { useMe } from "@/features/auth/hooks/use-me";
import { useGetBusiness } from "@/features/businesses/hooks/use-get-business";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  useListStaffMembers,
  useCreateStaffInvite,
  useDeactivateStaffMember,
  useReactivateStaffMember,
  useChangeStaffRole,
} from "../hooks/staff-profile-hooks";
import { useListRoles } from "../hooks/role-hooks";
import { InviteShareCard } from "./invite-share-card";
import { PendingInvitesSection } from "./pending-invites-section";
import { RolesSection } from "./roles-section";

function getStringId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * The generated schema types the nullable uuid `customRoleId` as
 * `Record<string, never> | null` because it is declared `type: object` with a
 * `format: uuid`. At runtime it is a uuid string; narrow it for comparisons.
 */
function getCustomRoleId(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function formatDate(dateStr: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
  }).format(new Date(dateStr));
}

function getStaffErrorKey(error: unknown, action: "role" | "status"): string {
  if (typeof error === "object" && error !== null && "status" in error) {
    const apiError = error as ApiError;
    if (apiError.status === 409 || apiError.code === "CONFLICT") {
      if (action === "role") return "ownerMembership";
      return "ownerMembershipOrAdminBlocked";
    }
    if (apiError.status === 400 || apiError.code === "VALIDATION_FAILED") {
      return "validation";
    }
  }
  return "generic";
}

type InviteRole =
  | "CASHIER"
  | "WAITER"
  | "MANAGER"
  | { customRoleId: string; customRoleName: string };

export function StaffPageContent() {
  const t = useTranslations("StaffPage");
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const activeBusinessId = getStringId(me.data?.businessId);

  // invite dialog state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState<InviteRole>("WAITER");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<StaffInvite | null>(null);

  // confirm state for deactivate/reactivate
  const [deactivateConfirmId, setDeactivateConfirmId] = useState<string | null>(
    null,
  );
  const [reactivateConfirmId, setReactivateConfirmId] = useState<string | null>(
    null,
  );

  // action error banner state (mutation failures: deactivate/reactivate/role)
  const [actionError, setActionError] = useState<string | null>(null);

  const list = useListStaffMembers({
    businessId: activeBusinessId,
    enabled: signedIn && Boolean(activeBusinessId),
  });
  const business = useGetBusiness(activeBusinessId ?? "", {
    businessId: activeBusinessId,
    enabled:
      signedIn && Boolean(activeBusinessId) && me.data?.userRole === "OWNER",
  });
  const createInvite = useCreateStaffInvite({ businessId: activeBusinessId });
  const deactivate = useDeactivateStaffMember({ businessId: activeBusinessId });
  const reactivate = useReactivateStaffMember({ businessId: activeBusinessId });
  const changeRole = useChangeStaffRole({ businessId: activeBusinessId });
  const roles = useListRoles({
    businessId: activeBusinessId,
    enabled:
      signedIn && Boolean(activeBusinessId) && me.data?.userRole === "OWNER",
  });

  const customRoleOptions = (roles.data?.roles ?? []).map((role) => ({
    customRoleId: role.id,
    customRoleName: role.name,
  }));

  const roleOptions: StaffRowProps["roleOptions"] = [
    { value: "OWNER", label: t("roles.owner"), disabled: true },
    { value: "CASHIER", label: t("roles.cashier") },
    { value: "MANAGER", label: t("roles.manager") },
    { value: "WAITER", label: t("roles.waiter") },
    ...customRoleOptions.map((option) => ({
      value: option,
      label: option.customRoleName,
    })),
  ];

  if (!signedIn || me.isLoading || list.isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (me.isError || list.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const staff = list.data?.data ?? [];

  const handleCreateInvite = async () => {
    setInviteError(null);
    setInviteSuccess(null);
    try {
      const input =
        typeof inviteRole === "string"
          ? { role: inviteRole }
          : {
              role: "MANAGER" as const,
              customRoleId: inviteRole.customRoleId,
            };
      const result = await createInvite.mutateAsync(
        input as CreateStaffInviteRequest,
      );
      setInviteSuccess(result);
      setInviteOpen(false);
    } catch (error) {
      const key = getStaffErrorKey(error, "status");
      setInviteError(t(`inviteErrors.${key}`));
    }
  };

  const handleRequestDeactivate = (id: string) => setDeactivateConfirmId(id);

  const handleConfirmDeactivate = async (id: string) => {
    try {
      await deactivate.mutateAsync(id);
    } catch (error) {
      const key = getStaffErrorKey(error, "status");
      setActionError(t(`errors.${key}`));
    } finally {
      setDeactivateConfirmId(null);
    }
  };

  const handleRequestReactivate = (id: string) => setReactivateConfirmId(id);

  const handleConfirmReactivate = async (id: string) => {
    try {
      await reactivate.mutateAsync(id);
    } catch (error) {
      const key = getStaffErrorKey(error, "status");
      setActionError(t(`errors.${key}`));
    } finally {
      setReactivateConfirmId(null);
    }
  };

  const handleRoleChange = async (id: string, option: InviteRole) => {
    try {
      const input =
        typeof option === "string"
          ? { role: option }
          : {
              role: "MANAGER" as const,
              customRoleId: option.customRoleId,
            };
      await changeRole.mutateAsync({
        staffMemberId: id,
        input: input as ChangeStaffRoleRequest,
      });
    } catch (error) {
      const key = getStaffErrorKey(error, "role");
      setActionError(t(`errors.${key}`));
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>

      {actionError && <Banner variant="error" title={actionError} />}

      <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-[1_1_16rem]">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {t("permissionsEyebrow")}
            </p>
            <h2 className="mt-1 text-xl font-semibold break-words">
              {t("permissionsTitle")}
            </h2>
            <p className="mt-1 text-base text-muted-foreground">
              {t("permissionsBody")}
            </p>
          </div>
          <Link
            href="/staff/permissions"
            className="touch-target-primary inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <SlidersHorizontal aria-hidden="true" className="size-5" />
            <span>{t("permissionsAction")}</span>
          </Link>
        </div>
      </section>

      <RolesSection businessId={activeBusinessId} />

      <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-[1_1_16rem]">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {t("inviteTitle")}
            </p>
            <h2 className="mt-1 text-xl font-semibold break-words">
              {t("inviteSubtitle")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setInviteError(null);
              setInviteSuccess(null);
              setInviteOpen(true);
            }}
            className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Plus aria-hidden="true" className="size-5" />
            <span>{t("inviteAction")}</span>
          </button>
        </div>

        {inviteSuccess && (
          <InviteShareCard key={inviteSuccess.id} invite={inviteSuccess} />
        )}

        {inviteOpen && (
          <div
            className="mt-4 rounded-2xl border bg-accent p-4"
            role="dialog"
            aria-labelledby="invite-title"
          >
            <h3 id="invite-title" className="text-lg font-semibold">
              {t("inviteDialogTitle")}
            </h3>
            <p className="mt-1 text-base text-muted-foreground">
              {t("inviteDialogBody")}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label htmlFor="invite-role" className="text-sm font-medium">
                {t("inviteRoleLabel")}
              </label>
              <select
                id="invite-role"
                value={
                  typeof inviteRole === "string"
                    ? inviteRole
                    : `custom:${inviteRole.customRoleId}`
                }
                onChange={(e) => {
                  const value = e.target.value;
                  if (value.startsWith("custom:")) {
                    const customRoleId = value.slice("custom:".length);
                    const customRole = customRoleOptions.find(
                      (option) => option.customRoleId === customRoleId,
                    );
                    setInviteRole(
                      customRole
                        ? {
                            customRoleId: customRole.customRoleId,
                            customRoleName: customRole.customRoleName,
                          }
                        : "WAITER",
                    );
                  } else {
                    setInviteRole(value as InviteRole);
                  }
                }}
                className="touch-target flex h-10 min-w-[140px] items-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <option value="WAITER">{t("roles.waiter")}</option>
                <option value="CASHIER">{t("roles.cashier")}</option>
                <option value="MANAGER">{t("roles.manager")}</option>
                {customRoleOptions.map((option) => (
                  <option
                    key={option.customRoleId}
                    value={`custom:${option.customRoleId}`}
                  >
                    {option.customRoleName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={createInvite.isPending}
                onClick={handleCreateInvite}
                className="touch-target-primary inline-flex items-center justify-center rounded-2xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60"
              >
                {createInvite.isPending
                  ? t("inviteSubmitting")
                  : t("inviteCreateAction")}
              </button>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="touch-target inline-flex items-center justify-center rounded-2xl border px-4 font-semibold"
              >
                {t("cancelAction")}
              </button>
            </div>
            {inviteError && (
              <div className="mt-3">
                <Banner variant="error" title={inviteError} />
              </div>
            )}
          </div>
        )}

        {me.data?.userRole === "OWNER" && (
          <PendingInvitesSection
            businessId={activeBusinessId}
            activeInviteId={inviteSuccess?.id ?? null}
            onInviteCancelled={() => setInviteSuccess(null)}
            readOnly={business.data?.accessLevel === "READ_ONLY"}
          />
        )}
      </section>

      <section className="min-w-0">
        <div className="mb-4">
          <h2 className="text-2xl font-semibold">{t("listTitle")}</h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("listBody")}
          </p>
        </div>

        {staff.length === 0 && list.isSuccess && (
          <div className="rounded-3xl border border-dashed p-6 text-base text-muted-foreground">
            {t("listEmpty")}
          </div>
        )}

        <div className="min-w-0 rounded-3xl border bg-card text-card-foreground shadow-sm overflow-hidden">
          {/* `relative` keeps the visually hidden labels of the table inside
              this scroll box; without it they widen the whole page. */}
          <div className="relative overflow-x-auto">
            <table className="stack-table w-full min-w-0" role="table">
              <thead>
                <tr className="border-b bg-accent/50">
                  <th
                    scope="col"
                    className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
                  >
                    {t("columns.name")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
                  >
                    {t("columns.email")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
                  >
                    {t("columns.role")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
                  >
                    {t("columns.status")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
                  >
                    {t("columns.created")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
                  >
                    {t("columns.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {staff.map((member) => (
                  <StaffRow
                    key={member.id}
                    member={member}
                    locale={locale}
                    t={t}
                    roleOptions={roleOptions}
                    customRoleOptions={customRoleOptions}
                    onDeactivate={() => handleRequestDeactivate(member.id)}
                    onReactivate={() => handleRequestReactivate(member.id)}
                    onConfirmDeactivate={(id) => handleConfirmDeactivate(id)}
                    onConfirmReactivate={(id) => handleConfirmReactivate(id)}
                    onRoleChange={handleRoleChange}
                    deactivateConfirmId={deactivateConfirmId}
                    reactivateConfirmId={reactivateConfirmId}
                    setDeactivateConfirmId={setDeactivateConfirmId}
                    setReactivateConfirmId={setReactivateConfirmId}
                    deactivating={
                      deactivate.isPending && deactivate.variables === member.id
                    }
                    reactivating={
                      reactivate.isPending && reactivate.variables === member.id
                    }
                    changingRole={
                      changeRole.isPending &&
                      (
                        changeRole.variables as
                          | {
                              staffMemberId: string;
                            }
                          | undefined
                      )?.staffMemberId === member.id
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}

interface StaffRowProps {
  member: StaffMember;
  locale: string;
  t: ReturnType<typeof useTranslations<"StaffPage">>;
  roleOptions: {
    value:
      | "OWNER"
      | "CASHIER"
      | "WAITER"
      | "MANAGER"
      | { customRoleId: string; customRoleName: string };
    label: string;
    disabled?: boolean;
  }[];
  customRoleOptions: { customRoleId: string; customRoleName: string }[];
  onDeactivate: () => void;
  onReactivate: () => void;
  onConfirmDeactivate: (id: string) => void;
  onConfirmReactivate: (id: string) => void;
  onRoleChange: (id: string, option: InviteRole) => void;
  deactivateConfirmId: string | null;
  reactivateConfirmId: string | null;
  setDeactivateConfirmId: (id: string | null) => void;
  setReactivateConfirmId: (id: string | null) => void;
  deactivating: boolean;
  reactivating: boolean;
  changingRole: boolean;
}

function StaffRow({
  member,
  locale,
  t,
  roleOptions,
  customRoleOptions,
  onDeactivate,
  onReactivate,
  onConfirmDeactivate,
  onConfirmReactivate,
  onRoleChange,
  deactivateConfirmId,
  reactivateConfirmId,
  setDeactivateConfirmId,
  setReactivateConfirmId,
  deactivating,
  reactivating,
  changingRole,
}: StaffRowProps) {
  const isOwner = member.role === "OWNER";
  const showDeactivateConfirm = deactivateConfirmId === member.id;
  const showReactivateConfirm = reactivateConfirmId === member.id;

  const statusText = member.isActive
    ? t("statuses.active")
    : t("statuses.inactive");
  const statusTone = member.isActive ? "text-status-free" : "text-status-error";

  const pendingAction = deactivating || reactivating || changingRole;

  return (
    <tr className="min-w-0">
      <td className="px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="shrink-0 size-10 rounded-full bg-primary/10 grid place-items-center"
            aria-hidden="true"
          >
            {member.role === "OWNER" ? (
              <Shield className="size-5 text-primary" />
            ) : member.role === "CASHIER" ? (
              <UserCheck className="size-5 text-primary" />
            ) : (
              <User className="size-5 text-primary" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-base font-medium break-words">
              {member.name}
              {isOwner && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  <Shield aria-hidden="true" className="size-3" />
                  {t("roles.owner")}
                </span>
              )}
            </p>
          </div>
        </div>
      </td>
      <td data-label={t("columns.email")} className="px-4 py-3">
        <p className="min-w-0 text-sm [overflow-wrap:anywhere] text-muted-foreground">
          <Mail className="mr-1 hidden size-3.5 md:inline" aria-hidden="true" />
          {member.email}
        </p>
      </td>
      <td data-label={t("columns.role")} className="px-4 py-3">
        <select
          value={
            getCustomRoleId(member.customRoleId)
              ? `custom:${getCustomRoleId(member.customRoleId)}`
              : member.role
          }
          onChange={(e) => {
            const value = e.target.value;
            const currentCustomId = getCustomRoleId(member.customRoleId);
            if (value === member.role && !currentCustomId) return;
            if (value.startsWith("custom:")) {
              const customRoleId = value.slice("custom:".length);
              if (customRoleId === currentCustomId) return;
              const option = customRoleOptions.find(
                (item) => item.customRoleId === customRoleId,
              );
              if (option) onRoleChange(member.id, option);
            } else if (value !== member.role || currentCustomId) {
              onRoleChange(
                member.id,
                value as "CASHIER" | "WAITER" | "MANAGER",
              );
            }
          }}
          disabled={isOwner || pendingAction}
          className="touch-target flex min-w-[120px] items-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          aria-label={t("columns.role")}
        >
          {roleOptions.map((opt) => (
            <option
              key={
                opt.value === "OWNER"
                  ? "OWNER"
                  : typeof opt.value === "object"
                    ? opt.value.customRoleId
                    : opt.value
              }
              value={
                opt.value === "OWNER"
                  ? "OWNER"
                  : typeof opt.value === "object"
                    ? `custom:${opt.value.customRoleId}`
                    : opt.value
              }
              disabled={opt.disabled}
            >
              {opt.label}
            </option>
          ))}
        </select>
      </td>
      <td data-label={t("columns.status")} className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1 text-sm font-medium ${statusTone}`}
        >
          {member.isActive ? (
            <UserCheck aria-hidden="true" className="size-4" />
          ) : (
            <UserX aria-hidden="true" className="size-4" />
          )}
          {statusText}
        </span>
      </td>
      <td
        data-label={t("columns.created")}
        className="px-4 py-3 text-sm text-muted-foreground"
      >
        {formatDate(member.createdAt, locale)}
      </td>
      <td data-row-actions className="px-4 py-3">
        <div className="flex flex-wrap items-center justify-end gap-2 md:flex-nowrap md:justify-start">
          {!isOwner && !pendingAction && (
            <>
              {member.isActive ? (
                <button
                  type="button"
                  onClick={onDeactivate}
                  className="touch-target inline-flex items-center justify-center rounded-xl border border-destructive/40 px-3 text-sm font-medium text-destructive hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label={t("actions.deactivate")}
                >
                  <UserMinus className="size-4" />
                  <span className="sr-only">{t("actions.deactivate")}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onReactivate}
                  className="touch-target inline-flex items-center justify-center rounded-xl border border-status-free/40 px-3 text-sm font-medium text-status-free hover:bg-status-free/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label={t("actions.reactivate")}
                >
                  <UserPlus className="size-4" />
                  <span className="sr-only">{t("actions.reactivate")}</span>
                </button>
              )}
            </>
          )}
          {showDeactivateConfirm && (
            <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-destructive bg-destructive/10 px-3 py-1">
              <span className="text-sm text-destructive">
                {t("actions.confirmDeactivate")}
              </span>
              <button
                type="button"
                onClick={() => onConfirmDeactivate(member.id)}
                disabled={deactivating}
                className="touch-target inline-flex items-center justify-center rounded-lg bg-destructive px-2 text-xs font-medium text-destructive-foreground disabled:opacity-60"
              >
                {deactivating
                  ? t("actions.submitting")
                  : t("actions.confirmAction")}
              </button>
              <button
                type="button"
                onClick={() => setDeactivateConfirmId(null)}
                className="touch-target inline-flex items-center justify-center rounded-lg border px-2 text-xs"
              >
                {t("actions.cancelAction")}
              </button>
            </div>
          )}
          {showReactivateConfirm && (
            <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-status-free bg-status-free/10 px-3 py-1">
              <span className="text-sm text-status-free">
                {t("actions.confirmReactivate")}
              </span>
              <button
                type="button"
                onClick={() => onConfirmReactivate(member.id)}
                disabled={reactivating}
                className="touch-target inline-flex items-center justify-center rounded-lg bg-status-free px-2 text-xs font-medium text-status-free-foreground disabled:opacity-60"
              >
                {reactivating
                  ? t("actions.submitting")
                  : t("actions.confirmAction")}
              </button>
              <button
                type="button"
                onClick={() => setReactivateConfirmId(null)}
                className="touch-target inline-flex items-center justify-center rounded-lg border px-2 text-xs"
              >
                {t("actions.cancelAction")}
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}
