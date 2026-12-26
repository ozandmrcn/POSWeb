/*
 * Member permissions section (Web PLAN 16.1).
 *
 * Lists the active business's staff members and lets the owner open a dialog
 * to edit each member's permission override and working-hours bypass. Owner
 * only: the route guard already gates /staff/* to OWNER; writes are disabled
 * in read-only workspaces and errors are mapped to translated messages.
 */

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import type { PermissionCatalogItem } from "@/lib/api/types";
import { useListStaffMembers } from "@/features/staff/hooks/staff-profile-hooks";
import {
  MemberPermissionsDialog,
  type StaffMemberWithPermissions,
} from "./member-permissions-dialog";

interface MemberPermissionsSectionProps {
  businessId: string | null;
  catalogItems: PermissionCatalogItem[];
  readOnly: boolean;
}

export function MemberPermissionsSection({
  businessId,
  catalogItems,
  readOnly,
}: MemberPermissionsSectionProps) {
  const t = useTranslations("Permissions");
  const {
    data: list,
    isLoading,
    isError,
    refetch,
  } = useListStaffMembers({
    businessId,
    enabled: Boolean(businessId),
  });
  const [openMember, setOpenMember] =
    useState<StaffMemberWithPermissions | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  if (isLoading) return <PosOsLoader label={t("loading")} inline />;
  if (isError) {
    setListError(t("errors.generic"));
  }

  const members = (list?.data ?? []) as StaffMemberWithPermissions[];

  if (listError) {
    return <Banner variant="error" title={listError} />;
  }

  return (
    <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
      <div className="flex min-w-0 items-start justify-between gap-4 sm:flex-col sm:items-start">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h2 className="mt-1 text-2xl font-semibold break-words">
            {t("members.title")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("members.body")}
          </p>
        </div>
      </div>

      {members.length === 0 && (
        <div className="mt-4 rounded-xl border border-dashed bg-muted/50 p-6 text-center text-base text-muted-foreground">
          {t("members.listEmpty")}
        </div>
      )}

      <div className="relative mt-4 overflow-x-auto">
        <table className="stack-table w-full min-w-0" role="table">
          <thead>
            <tr className="border-b bg-accent/50">
              <th
                scope="col"
                className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
              >
                {t("members.columns.name")}
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
              >
                {t("members.columns.role")}
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
              >
                {t("members.columns.override")}
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
              >
                {t("members.columns.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {members.map((member) => (
              <tr key={member.id} className="min-w-0">
                <td className="px-4 py-3">
                  <p className="text-base font-medium break-words">
                    {member.name}
                  </p>
                </td>
                <td
                  data-label={t("members.columns.role")}
                  className="px-4 py-3"
                >
                  <span className="text-sm text-muted-foreground">
                    {t(
                      member.role === "MANAGER"
                        ? "roleManager"
                        : member.role === "CASHIER"
                          ? "roleCashier"
                          : "roleWaiter",
                    )}
                  </span>
                </td>
                <td
                  data-label={t("members.columns.override")}
                  className="px-4 py-3"
                >
                  <span
                    className={`text-xs font-medium ${
                      (member.permissionsOverride ?? []).length > 0
                        ? "text-status-free"
                        : "text-muted-foreground"
                    }`}
                  >
                    {(member.permissionsOverride ?? []).length > 0
                      ? t("members.customOverride")
                      : t("members.inheritsRole", {
                          role: t(
                            member.role === "MANAGER"
                              ? "roleManager"
                              : member.role === "CASHIER"
                                ? "roleCashier"
                                : "roleWaiter",
                          ),
                        })}
                  </span>
                </td>
                <td data-row-actions className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setOpenMember(member)}
                    disabled={readOnly}
                    className="touch-target inline-flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium disabled:opacity-60"
                    aria-label={t("members.editAction")}
                  >
                    {t("members.editAction")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {openMember && (
        <MemberPermissionsDialog
          open
          member={openMember}
          catalogItems={catalogItems}
          businessId={businessId}
          readOnly={readOnly}
          onClose={() => setOpenMember(null)}
          onSuccess={() => {
            setOpenMember(null);
            void refetch();
          }}
        />
      )}
    </section>
  );
}
