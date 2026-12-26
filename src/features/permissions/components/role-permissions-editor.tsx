/*
 * Role permissions editor (Web PLAN 16.1).
 *
 * Configures permissions and working-hours enforcement for a single role
 * (CASHIER or WAITER) of the active business using translated collapsible
 * categories and a search input. Owner-only: writes are disabled in read-only
 * workspaces and backend errors map to translated messages.
 */
"use client";

import { Check, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  PermissionCatalog,
  PermissionKey,
  StaffRole,
} from "@/lib/api/types";
import {
  useGetRolePermissions,
  useUpdateRolePermissions,
} from "../hooks/use-get-role-permissions";
import { mapPermissionsError } from "../permissions-errors";
import { PermissionGroupAccordion } from "./permission-group-accordion";

const ROLE_LABEL_KEYS = {
  MANAGER: "roleManager",
  CASHIER: "roleCashier",
  WAITER: "roleWaiter",
} as const;

interface RolePermissionEditorProps {
  role: StaffRole;
  catalog: PermissionCatalog;
  businessId: string | null;
  readOnly: boolean;
}

function samePermissions(
  a: readonly PermissionKey[],
  b: readonly PermissionKey[],
): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((k) => setA.has(k));
}

function RolePermissionEditorContent({
  role,
  catalog,
  businessId,
  readOnly,
  config,
}: RolePermissionEditorProps & {
  config: NonNullable<ReturnType<typeof useGetRolePermissions>["data"]>;
}) {
  const t = useTranslations("Permissions");
  const update = useUpdateRolePermissions({ role, businessId });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [selected, setSelected] = useState<PermissionKey[]>(() => [
    ...config.permissions,
  ]);
  const [enforce, setEnforce] = useState<boolean>(
    () => config.enforceWorkingHours,
  );

  const isDirty = useMemo(
    () =>
      enforce !== config.enforceWorkingHours ||
      !samePermissions(selected, config.permissions),
    [config.enforceWorkingHours, config.permissions, enforce, selected],
  );

  const toggle = (key: PermissionKey) => {
    setSavedNotice(false);
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const setMany = (keys: readonly PermissionKey[], enabled: boolean) => {
    setSavedNotice(false);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        if (enabled) next.add(key);
        else next.delete(key);
      }
      return [...next];
    });
  };

  const onSave = async () => {
    setSubmitError(null);
    setSavedNotice(false);
    setIsSaving(true);
    try {
      await update.mutateAsync({
        permissions: selected,
        enforceWorkingHours: enforce,
      });
      setSavedNotice(true);
    } catch (error) {
      setSubmitError(t(`errors.${mapPermissionsError(error).key}`));
    } finally {
      setIsSaving(false);
    }
  };

  const roleLabel = t(ROLE_LABEL_KEYS[role]);

  return (
    <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold break-words">{roleLabel}</h2>
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
              {selected.length} / {catalog.permissions.length}
            </span>
            {config.isCustomized && (
              <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {t("customized")}
              </span>
            )}
          </div>
          <p className="mt-1 max-w-prose text-base text-muted-foreground">
            {t("roleBody")}
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          disabled={readOnly || isSaving || !isDirty}
          onClick={onSave}
          className="min-h-12 w-full shrink-0 sm:w-auto"
        >
          {isSaving ? t("saving") : t("saveAction")}
        </Button>
      </div>

      {submitError && (
        <Banner variant="error" title={submitError} className="mt-4" />
      )}
      {savedNotice && !isDirty && (
        <Banner variant="success" title={t("savedNotice")} className="mt-4" />
      )}

      <div className="relative mt-5">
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
          className="min-h-12 pl-10"
        />
      </div>

      <div className="mt-4">
        <PermissionGroupAccordion
          items={catalog.permissions}
          selected={selected}
          onToggle={toggle}
          onSetMany={setMany}
          disabled={readOnly}
          searchQuery={searchQuery}
          defaultOpenFirst
        />
      </div>

      <div className="mt-5">
        <label
          htmlFor={`enforce-working-hours-${role}`}
          className={cn(
            "flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
            enforce ? "border-primary/40 bg-primary/8" : "bg-muted/30",
            readOnly && "cursor-not-allowed opacity-70",
          )}
        >
          <input
            id={`enforce-working-hours-${role}`}
            type="checkbox"
            checked={enforce}
            onChange={(e) => {
              setSavedNotice(false);
              setEnforce(e.target.checked);
            }}
            disabled={readOnly}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
              enforce
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/40 bg-background",
            )}
          >
            {enforce && <Check className="size-3.5 stroke-[3]" />}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">
              {t("enforceWorkingHoursLabel")}
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {t("enforceWorkingHoursDescription")}
            </span>
          </span>
        </label>
      </div>
    </section>
  );
}

export function RolePermissionEditor({
  role,
  catalog,
  businessId,
  readOnly,
}: RolePermissionEditorProps) {
  const t = useTranslations("Permissions");
  const { data: config, isLoading } = useGetRolePermissions({
    role,
    businessId,
  });

  if (isLoading) return <PosOsLoader label={t("loading")} inline />;
  if (!config) return null;

  const configKey =
    config.permissions.join(",") + "|" + config.enforceWorkingHours;

  return (
    <RolePermissionEditorContent
      key={configKey}
      role={role}
      catalog={catalog}
      businessId={businessId}
      readOnly={readOnly}
      config={config}
    />
  );
}
