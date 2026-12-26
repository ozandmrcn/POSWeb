/*
 * Member permissions dialog (Web PLAN 16.1).
 *
 * Edits one staff member's permission override and working-hours bypass using
 * the shared translated collapsible category accordion. Leaving every
 * permission unchecked sends a null override so the member inherits their
 * role defaults.
 */
"use client";

import { Check, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  PermissionCatalogItem,
  PermissionKey,
  StaffMember,
} from "@/lib/api/types";
import { useUpdateStaffMemberPermissions } from "../hooks/use-update-staff-member-permissions";
import { mapPermissionsError } from "../permissions-errors";
import {
  memberPermissionsSchema,
  type MemberPermissionValues,
} from "../permissions-schemas";
import { PermissionGroupAccordion } from "./permission-group-accordion";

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
  const [searchQuery, setSearchQuery] = useState("");

  const [values, setValues] = useState<MemberPermissionValues>({
    permissionsOverride: member.permissionsOverride ?? null,
    bypassWorkingHours: member.bypassWorkingHours ?? false,
  });

  const selected = values.permissionsOverride ?? [];

  const togglePermission = (key: PermissionKey) => {
    setValues((prev) => {
      const current = prev.permissionsOverride ?? [];
      if (current.includes(key)) {
        const next = current.filter((k) => k !== key);
        return {
          ...prev,
          permissionsOverride: next.length === 0 ? null : next,
        };
      }
      return {
        ...prev,
        permissionsOverride: [...current, key].sort(),
      };
    });
  };

  const setManyPermissions = (
    keys: readonly PermissionKey[],
    enabled: boolean,
  ) => {
    setValues((prev) => {
      const next = new Set(prev.permissionsOverride ?? []);
      for (const key of keys) {
        if (enabled) next.add(key);
        else next.delete(key);
      }
      const sorted = [...next].sort();
      return {
        ...prev,
        permissionsOverride: sorted.length === 0 ? null : sorted,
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

  const hasOverride = selected.length > 0;
  const roleLabel = t(
    member.role === "MANAGER"
      ? "roleManager"
      : member.role === "CASHIER"
        ? "roleCashier"
        : "roleWaiter",
  );

  return (
    <DialogContent
      className="flex max-h-[85dvh] flex-col md:max-w-[640px]"
      closeLabel={closeLabel}
    >
      <DialogHeader>
        <DialogTitle>
          {t("members.dialogTitle", { name: member.name })}
        </DialogTitle>
        <DialogDescription>{t("members.dialogBody")}</DialogDescription>
      </DialogHeader>

      {submitError && (
        <Banner variant="error" title={submitError} className="mt-2" />
      )}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="min-h-11 pl-10"
          />
        </div>

        <PermissionGroupAccordion
          items={catalogItems}
          selected={selected}
          onToggle={togglePermission}
          onSetMany={setManyPermissions}
          disabled={readOnly}
          searchQuery={searchQuery}
        />

        <label
          htmlFor="member-bypass-working-hours"
          className={cn(
            "flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
            values.bypassWorkingHours
              ? "border-primary/40 bg-primary/8"
              : "bg-muted/30",
            readOnly && "cursor-not-allowed opacity-70",
          )}
        >
          <input
            id="member-bypass-working-hours"
            type="checkbox"
            checked={values.bypassWorkingHours ?? false}
            onChange={(e) =>
              setValues({ ...values, bypassWorkingHours: e.target.checked })
            }
            disabled={readOnly}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
              values.bypassWorkingHours
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/40 bg-background",
            )}
          >
            {values.bypassWorkingHours && (
              <Check className="size-3.5 stroke-[3]" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">
              {t("members.bypassWorkingHoursLabel")}
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {t("members.bypassWorkingHoursDescription")}
            </span>
          </span>
        </label>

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
          {t("members.cancelAction")}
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
