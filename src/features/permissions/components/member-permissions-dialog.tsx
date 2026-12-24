/*
 * Member permissions dialog (Web PLAN 16.1).
 *
 * Edits one staff member's permission override and working-hours bypass.
 * Owner-only: writes are disabled in read-only workspaces and backend errors
 * are mapped to translated messages. Leaving every permission unchecked sends
 * a null override, which makes the member inherit their role's defaults.
 */

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { Banner } from "@/components/banner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type {
  PermissionCatalogItem,
  PermissionKey,
  StaffMember,
} from "@/lib/api/types";
import { useUpdateStaffMemberPermissions } from "../hooks/use-update-staff-member-permissions";
import {
  memberPermissionsSchema,
  type MemberPermissionValues,
} from "../permissions-schemas";
import { mapPermissionsError } from "../permissions-errors";

/** Staff member with optional permission override fields (not in backend list). */
export interface StaffMemberWithPermissions extends StaffMember {
  permissionsOverride?: PermissionKey[] | null;
  bypassWorkingHours?: boolean;
}

interface MemberPermissionsDialogProps {
  open: boolean;
  member: StaffMemberWithPermissions;
  catalogItems: PermissionCatalogItem[];
  businessId: string | null;
  readOnly: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

function MemberPermissionsDialogContent({
  member,
  catalogItems,
  businessId,
  readOnly,
  onClose,
  onSuccess,
  closeLabel,
}: Omit<MemberPermissionsDialogProps, "open"> & { closeLabel: string }) {
  const t = useTranslations("Permissions");
  const update = useUpdateStaffMemberPermissions({
    staffMemberId: member.id,
    businessId,
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Initialize from member props; track edits locally
  const [values, setValues] = useState<MemberPermissionValues>({
    permissionsOverride: member.permissionsOverride ?? null,
    bypassWorkingHours: member.bypassWorkingHours ?? false,
  });

  const togglePermission = (key: PermissionKey) => {
    setValues((prev) => {
      const current = prev.permissionsOverride ?? [];
      if (current.includes(key)) {
        return {
          ...prev,
          permissionsOverride:
            current.length === 1 ? null : current.filter((k) => k !== key),
        };
      }
      return {
        ...prev,
        permissionsOverride: [...current, key].sort(),
      };
    });
  };

  const onSave = async () => {
    setSubmitError(null);
    setIsSaving(true);
    try {
      memberPermissionsSchema.parse(values);
      await update.mutateAsync(values);
      onSuccess?.();
      onClose();
    } catch (error) {
      if (error instanceof z.ZodError) {
        setSubmitError(t("errors.validation"));
      } else {
        setSubmitError(t(`errors.${mapPermissionsError(error).key}`));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const hasOverride = (member.permissionsOverride ?? []).length > 0;
  const roleLabel =
    member.role === "CASHIER" ? t("roleCashier") : t("roleWaiter");

  return (
    <DialogContent className="md:max-w-[480px]" closeLabel={closeLabel}>
      <DialogHeader>
        <DialogTitle>
          {t("members.dialogTitle", { name: member.name })}
        </DialogTitle>
        <DialogDescription>{t("members.dialogBody")}</DialogDescription>
      </DialogHeader>

      {submitError && (
        <Banner variant="error" title={submitError} className="mt-3" />
      )}

      <div className="mt-4 space-y-4">
        <div className="rounded-xl border bg-muted/50 p-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-2">
            {t("members.permissionsLabel")}
          </h3>
          <p className="text-xs text-muted-foreground mb-3">
            {t("members.inheritHint")}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {catalogItems.map((item) => {
              const current = values.permissionsOverride ?? [];
              const checked = current.includes(item.key);
              return (
                <label
                  key={item.key}
                  className="touch-target flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePermission(item.key)}
                    disabled={readOnly}
                    className="shrink-0"
                  />
                  <span className="min-w-0 break-words">
                    {item.description}
                  </span>
                </label>
              );
            })}
            {catalogItems.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t("errors.notFound")}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-muted/50 p-3">
          <label className="flex min-h-11 items-center gap-2 cursor-pointer">
            <input
              id="member-bypass-working-hours"
              type="checkbox"
              checked={values.bypassWorkingHours ?? false}
              onChange={(e) =>
                setValues({ ...values, bypassWorkingHours: e.target.checked })
              }
              disabled={readOnly}
              className="shrink-0"
            />
            <span className="text-sm font-medium">
              {t("members.bypassWorkingHoursLabel")}
            </span>
          </label>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("members.bypassWorkingHoursDescription")}
          </p>
        </div>

        <p className="text-xs text-muted-foreground">
          {hasOverride
            ? t("members.customOverride")
            : t("members.inheritsRole", { role: roleLabel })}
        </p>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSaving}
        >
          {t("cancelAction")}
        </Button>
        <Button type="button" onClick={onSave} disabled={readOnly || isSaving}>
          {isSaving ? t("saving") : t("members.saveAction")}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function MemberPermissionsDialog({
  open,
  member,
  catalogItems,
  businessId,
  readOnly,
  onClose,
  onSuccess,
}: MemberPermissionsDialogProps) {
  const t = useTranslations("Permissions");
  if (!open) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {/* Key by member ID so the content remounts when the member changes,
          avoiding useEffect sync and the lint warning. */}
      <MemberPermissionsDialogContent
        key={member.id}
        member={member}
        catalogItems={catalogItems}
        businessId={businessId}
        readOnly={readOnly}
        onClose={onClose}
        onSuccess={onSuccess}
        closeLabel={t("members.editAction")}
      />
    </Dialog>
  );
}
