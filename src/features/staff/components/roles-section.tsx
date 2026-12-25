/*
 * Custom role management inside /staff (Web PLAN 26.2).
 *
 * Owner-only list of built-in role templates (MANAGER / CASHIER / WAITER) and
 * owner-created custom roles, each with a name, base template badge and active
 * member count. The "Add role" dialog lets the owner pick a template or start
 * blank, edit the grouped permission checkboxes and toggle working-hours
 * enforcement. Delete asks for confirmation and surfaces `409 CONFLICT` when
 * members or pending invites still reference the role. Backend authorization
 * and the `400`/`403`/`404`/`409` decisions remain authoritative; this UI only
 * sends what the OpenAPI contract accepts.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Pencil, Trash2, Shield, Users } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { PERMISSION_KEYS } from "@/features/permissions/permissions-schemas";
import type { PermissionKey } from "@/lib/api/types";
import {
  useListRoles,
  useCreateRole,
  useUpdateRole,
  useDeleteRole,
  type RoleHookOptions,
} from "../hooks/role-hooks";
import { useMe } from "@/features/auth/hooks/use-me";
import type { Role, RoleTemplate } from "@/lib/api/types";

type TemplateKey = "MANAGER" | "CASHIER" | "WAITER";

const PERMISSION_GROUPS: { title: string; keys: PermissionKey[] }[] = [
  {
    title: "Tables",
    keys: PERMISSION_KEYS.filter(
      (k) => k.startsWith("TABLES") || k.startsWith("TABLE_"),
    ),
  },
  {
    title: "Catalog",
    keys: PERMISSION_KEYS.filter((k) => k.startsWith("CATALOG")),
  },
  {
    title: "Bills",
    keys: PERMISSION_KEYS.filter((k) => k.startsWith("BILLS")),
  },
  {
    title: "Receipts & fiscal",
    keys: PERMISSION_KEYS.filter(
      (k) =>
        k.startsWith("RECEIPTS") ||
        k.startsWith("FISCAL") ||
        k.startsWith("INVOICES"),
    ),
  },
  {
    title: "Reports & stock",
    keys: PERMISSION_KEYS.filter(
      (k) => k.startsWith("REPORTS") || k.startsWith("STOCK"),
    ),
  },
  {
    title: "Other",
    keys: PERMISSION_KEYS.filter(
      (k) =>
        !k.startsWith("TABLES") &&
        !k.startsWith("TABLE_") &&
        !k.startsWith("CATALOG") &&
        !k.startsWith("BILLS") &&
        !k.startsWith("RECEIPTS") &&
        !k.startsWith("FISCAL") &&
        !k.startsWith("INVOICES") &&
        !k.startsWith("REPORTS") &&
        !k.startsWith("STOCK"),
    ),
  },
].filter((group) => group.keys.length > 0);

function humanizePermissionKey(key: PermissionKey): string {
  return key
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function RolesSection({ businessId }: RoleHookOptions) {
  const t = useTranslations("RolesSection");
  const me = useMe();
  const ownerOnly = me.data?.userRole === "OWNER";
  const list = useListRoles({
    businessId,
    enabled: Boolean(businessId) && ownerOnly,
  });
  const createRole = useCreateRole({ businessId });
  const updateRole = useUpdateRole({ businessId });
  const deleteRole = useDeleteRole({ businessId });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [deletingRoleId, setDeletingRoleId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!ownerOnly) return null;

  if (list.isLoading) {
    return (
      <div className="text-base text-muted-foreground">{t("loading")}</div>
    );
  }
  if (list.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const templates = list.data?.templates ?? [];
  const roles = list.data?.roles ?? [];

  const handleSubmit = async (payload: {
    name: string;
    template: TemplateKey | null;
    permissions: PermissionKey[];
    enforceWorkingHours: boolean;
  }) => {
    setActionError(null);
    try {
      if (editingRole) {
        await updateRole.mutateAsync({
          roleId: editingRole.id,
          input: {
            name: payload.name,
            permissions: payload.permissions,
            enforceWorkingHours: payload.enforceWorkingHours,
          },
        });
      } else {
        await createRole.mutateAsync({
          name: payload.name,
          template: payload.template,
          permissions: payload.permissions,
          enforceWorkingHours: payload.enforceWorkingHours,
        });
      }
      setDialogOpen(false);
      setEditingRole(null);
    } catch {
      setActionError(t("errors.generic"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRoleId) return;
    setActionError(null);
    try {
      await deleteRole.mutateAsync(deletingRoleId);
      setDeletingRoleId(null);
    } catch (error) {
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? (error as { status?: number }).status
          : undefined;
      setActionError(
        status === 409 ? t("errors.roleInUse") : t("errors.generic"),
      );
      setDeletingRoleId(null);
    }
  };

  return (
    <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-[1_1_16rem]">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {t("eyebrow")}
          </p>
          <h2 className="mt-1 text-xl font-semibold break-words">
            {t("title")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">{t("body")}</p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingRole(null);
            setActionError(null);
            setDialogOpen(true);
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          {t("addRole")}
        </Button>
      </div>

      {actionError && (
        <div className="mt-4">
          <Banner variant="error" title={actionError} />
        </div>
      )}

      <ul className="mt-4 divide-y divide-border/70">
        {templates.map((template) => (
          <RoleRow
            key={template.key}
            role={{
              id: `template-${template.key}`,
              name: template.name,
              kind: "builtin",
              template: template.key,
              memberCount: 0,
              permissions: template.permissions,
              enforceWorkingHours: false,
              createdAt: "",
              updatedAt: "",
            }}
            template={template}
            isTemplate
            onEdit={() => setEditingRole(null)}
            onDelete={() => undefined}
            deleting={false}
            t={t}
          />
        ))}
        {roles.map((role) => (
          <RoleRow
            key={role.id}
            role={role}
            isTemplate={false}
            onEdit={() => {
              setEditingRole(role);
              setActionError(null);
              setDialogOpen(true);
            }}
            onDelete={() => setDeletingRoleId(role.id)}
            deleting={deleteRole.isPending && deleteRole.variables === role.id}
            t={t}
          />
        ))}
      </ul>

      {dialogOpen && (
        <RoleDialog
          templates={templates}
          editingRole={editingRole}
          isPending={createRole.isPending || updateRole.isPending}
          onClose={() => {
            setDialogOpen(false);
            setEditingRole(null);
          }}
          onSubmit={handleSubmit}
          t={t}
        />
      )}

      {deletingRoleId && (
        <div
          className="mt-4 rounded-2xl border border-destructive bg-destructive/10 p-4"
          role="dialog"
          aria-labelledby="delete-role-title"
        >
          <p id="delete-role-title" className="text-base font-medium">
            {t("deleteConfirmTitle")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("deleteConfirmBody")}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleteRole.isPending}
            >
              {deleteRole.isPending ? t("submitting") : t("confirmDelete")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingRoleId(null)}
            >
              {t("cancelAction")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

interface RoleRowProps {
  role: Role;
  isTemplate: boolean;
  template?: RoleTemplate;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
  t: ReturnType<typeof useTranslations<"RolesSection">>;
}

function RoleRow({
  role,
  isTemplate,
  onEdit,
  onDelete,
  deleting,
  t,
}: RoleRowProps) {
  const isCustom = role.kind === "custom";
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-base font-medium break-words">
          {isCustom ? (
            <Users aria-hidden="true" className="size-4 text-primary" />
          ) : (
            <Shield aria-hidden="true" className="size-4 text-primary" />
          )}
          {role.name}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {isCustom
            ? [
                role.template
                  ? t(`template.${role.template}`)
                  : t("template.blank"),
                t("memberCount", { count: role.memberCount }),
              ].join(" · ")
            : t("templateBuiltin")}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onEdit}
          disabled={isTemplate || deleting}
        >
          <Pencil aria-hidden="true" className="size-4" />
          <span className="sr-only">{t("edit")}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDelete}
          disabled={isTemplate || deleting}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          <span className="sr-only">{t("delete")}</span>
        </Button>
      </div>
    </li>
  );
}

interface RoleDialogProps {
  templates: RoleTemplate[];
  editingRole: Role | null;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    template: TemplateKey | null;
    permissions: PermissionKey[];
    enforceWorkingHours: boolean;
  }) => Promise<void>;
  t: ReturnType<typeof useTranslations<"RolesSection">>;
}

function RoleDialog({
  templates,
  editingRole,
  isPending,
  onClose,
  onSubmit,
  t,
}: RoleDialogProps) {
  const [name, setName] = useState(editingRole?.name ?? "");
  const [template, setTemplate] = useState<TemplateKey | null>(
    editingRole?.template ?? null,
  );
  const [permissions, setPermissions] = useState<PermissionKey[]>(
    (editingRole?.permissions as PermissionKey[] | undefined) ?? [],
  );
  const [enforceWorkingHours, setEnforceWorkingHours] = useState(
    editingRole?.enforceWorkingHours ?? false,
  );

  const handleToggle = (key: PermissionKey) => {
    setPermissions((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || isPending) return;
    void onSubmit({
      name: name.trim(),
      template,
      permissions,
      enforceWorkingHours,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-dialog-title"
    >
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border bg-card p-5 shadow-lg sm:p-6"
      >
        <h2 id="role-dialog-title" className="text-lg font-semibold">
          {editingRole ? t("editRole") : t("newRole")}
        </h2>

        <div className="mt-4 flex flex-col gap-3">
          <label htmlFor="role-name" className="text-sm font-medium">
            {t("nameLabel")}
          </label>
          <input
            id="role-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={1}
            maxLength={40}
            required
            className="touch-target h-10 w-full rounded-xl border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <span className="text-sm font-medium">{t("templateLabel")}</span>
          <select
            value={template ?? ""}
            onChange={(event) =>
              setTemplate(
                event.target.value === ""
                  ? null
                  : (event.target.value as TemplateKey),
              )
            }
            className="touch-target h-10 w-full rounded-xl border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <option value="">{t("templateBlank")}</option>
            {templates.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4">
          <p className="text-sm font-medium">{t("permissionsLabel")}</p>
          <ul className="mt-2 space-y-3">
            {PERMISSION_GROUPS.map((group) => (
              <li key={group.title}>
                <p className="text-sm font-semibold text-muted-foreground">
                  {group.title}
                </p>
                <ul className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {group.keys.map((key) => (
                    <li key={key}>
                      <label className="flex min-h-11 items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={permissions.includes(key)}
                          onChange={() => handleToggle(key)}
                          className="size-4"
                        />
                        {humanizePermissionKey(key)}
                      </label>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>

        <label className="mt-4 flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enforceWorkingHours}
            onChange={(event) => setEnforceWorkingHours(event.target.checked)}
            className="size-4"
          />
          {t("enforceWorkingHours")}
        </label>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={isPending}>
            {isPending ? t("submitting") : t("save")}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("cancelAction")}
          </Button>
        </div>
      </form>
    </div>
  );
}
