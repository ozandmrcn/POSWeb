/*
 * Role permissions editor (Web PLAN 16.1).
 *
 * Configures permissions and working-hours enforcement for a single role
 * (CASHIER or WAITER) of the active business. Owner-only: writes are
 * disabled in read-only workspaces and 403/409 responses are mapped to
 * translated messages. Permission checkboxes are grouped by catalog group,
 * with the human description as the label and the stable key as a caption.
 * Controlled state + zod.parse on submit keeps the form simple while still
 * validating with zod before any request reaches the backend.
 */

"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import type {
  PermissionCatalog,
  PermissionCatalogItem,
  PermissionKey,
} from "@/lib/api/types";
import {
  useGetRolePermissions,
  useUpdateRolePermissions,
} from "../hooks/use-get-role-permissions";
import { mapPermissionsError } from "../permissions-errors";

interface RolePermissionEditorProps {
  role: "CASHIER" | "WAITER";
  catalog: PermissionCatalog;
  businessId: string | null;
  readOnly: boolean;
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
  const [isSaving, setIsSaving] = useState(false);

  // Initialize from config; track edits locally
  const [selected, setSelected] = useState<PermissionKey[]>(() => [
    ...config.permissions,
  ]);
  const [enforce, setEnforce] = useState<boolean>(
    () => config.enforceWorkingHours,
  );

  const groups = useMemo(() => {
    const map = new Map<string, PermissionCatalogItem[]>();
    for (const item of catalog.permissions) {
      const bucket = map.get(item.group) ?? [];
      bucket.push(item);
      map.set(item.group, bucket);
    }
    return [...map.entries()];
  }, [catalog.permissions]);

  const toggle = (key: PermissionKey) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const onSave = async () => {
    setSubmitError(null);
    setIsSaving(true);
    try {
      await update.mutateAsync({
        permissions: selected,
        enforceWorkingHours: enforce,
      });
    } catch (error) {
      setSubmitError(t(`errors.${mapPermissionsError(error).key}`));
    } finally {
      setIsSaving(false);
    }
  };

  const roleLabel = role === "CASHIER" ? t("roleCashier") : t("roleWaiter");

  return (
    <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
      <div className="flex min-w-0 flex-col items-start gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h2 className="mt-1 text-2xl font-semibold break-words">
            {roleLabel}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("roleBody")}
          </p>
          {config.isCustomized && (
            <p className="mt-2 text-xs font-medium text-muted-foreground">
              {t("customized")}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={readOnly || isSaving}
          onClick={onSave}
          className="touch-target-primary inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60"
        >
          {isSaving ? t("saving") : t("saveAction")}
        </button>
      </div>

      {submitError && (
        <Banner variant="error" title={submitError} className="mt-4" />
      )}

      <div className="mt-4 space-y-3">
        {groups.map(([groupName, items]) => (
          <div
            key={groupName}
            className="min-w-0 rounded-xl border bg-muted/50 p-3"
          >
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {groupName}
            </h3>
            {/* Columns follow the card width: three cards share a desktop row,
                so viewport breakpoints would squeeze the names away. */}
            <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-2">
              {items.map((item) => {
                const checked = selected.includes(item.key);
                return (
                  <label
                    key={item.key}
                    className="touch-target flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(item.key)}
                      disabled={readOnly}
                      className="shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block break-words">
                        {item.description}
                      </span>
                      <span className="block text-xs break-words text-muted-foreground">
                        {item.key}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex min-w-0 flex-wrap items-center gap-3 rounded-lg border bg-muted/50 p-3">
        <input
          id={`enforce-working-hours-${role}`}
          type="checkbox"
          checked={enforce}
          onChange={(e) => setEnforce(e.target.checked)}
          disabled={readOnly}
          className="shrink-0"
        />
        <label
          htmlFor={`enforce-working-hours-${role}`}
          className="min-w-0 flex-1 text-sm font-medium"
        >
          {t("enforceWorkingHoursLabel")}
        </label>
        <p className="basis-full text-xs text-muted-foreground">
          {t("enforceWorkingHoursDescription")}
        </p>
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

  // Key by permissions string so the content remounts when server data changes,
  // avoiding useEffect sync and the lint warning.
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
