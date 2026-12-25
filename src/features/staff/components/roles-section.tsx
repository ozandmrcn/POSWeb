/*
 * Custom role management inside /staff (Web PLAN 26.2), owner only.
 *
 * Lists the built-in roles (edited on the permissions screen) and the custom
 * roles. A new role starts from a built-in role, an existing custom role or
 * nothing, and its permissions, pre-filled from that start, can be changed
 * before saving. Permission names come translated from the backend catalog.
 * The backend decides duplicates and whether a role is still in use (409).
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMe } from "@/features/auth/hooks/use-me";
import { PermissionGroupAccordion } from "@/features/permissions/components/permission-group-accordion";
import { useGetPermissionCatalog } from "@/features/permissions/hooks/use-get-permission-catalog";
import { Link } from "@/i18n/navigation";
import type {
  CustomRole,
  ListRolesResponse,
  PermissionKey,
} from "@/lib/api/types";
import {
  useCreateRole,
  useDeleteRole,
  useListRoles,
  useUpdateRole,
} from "../hooks/role-hooks";
import { ROLE_ICONS } from "../role-icons";

const ROLE_KEYS = {
  MANAGER: "template.MANAGER",
  CASHIER: "template.CASHIER",
  WAITER: "template.WAITER",
} as const;

function errorStatus(error: unknown): number | undefined {
  return (error as { status?: number } | null)?.status;
}

export function RolesSection({
  businessId,
  readOnly = false,
}: {
  businessId: string | null;
  readOnly?: boolean;
}) {
  const t = useTranslations("RolesSection");
  const me = useMe();
  const isOwner = me.data?.userRole === "OWNER";
  const list = useListRoles({
    businessId,
    enabled: Boolean(businessId) && isOwner,
  });
  const deleteRole = useDeleteRole({ businessId });

  /* "new", the role being edited, or closed. */
  const [form, setForm] = useState<CustomRole | "new" | null>(null);
  const [deleting, setDeleting] = useState<CustomRole | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!isOwner) return null;

  if (list.isLoading) {
    return (
      <div className="text-base text-muted-foreground">{t("loading")}</div>
    );
  }
  if (list.isError || !list.data) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const { builtInRoles, customRoles } = list.data;

  const confirmDelete = async () => {
    if (!deleting) return;
    setActionError(null);
    try {
      await deleteRole.mutateAsync(deleting.id);
    } catch (error) {
      setActionError(
        t(errorStatus(error) === 409 ? "errors.roleInUse" : "errors.generic"),
      );
    }
    setDeleting(null);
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
          className="min-h-11"
          disabled={readOnly}
          onClick={() => {
            setActionError(null);
            setForm("new");
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          {t("addRole")}
        </Button>
      </div>

      {actionError && (
        <Banner variant="error" title={actionError} className="mt-4" />
      )}

      <ul className="mt-4 divide-y divide-border/70">
        {builtInRoles.map((role) => {
          const Icon = ROLE_ICONS[role.role];
          return (
            <li
              key={role.role}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <p className="flex items-center gap-2 text-base font-medium">
                <Icon aria-hidden="true" className="size-4 text-primary" />
                {t(ROLE_KEYS[role.role])}
                <span className="text-sm font-normal text-muted-foreground">
                  {t("templateBuiltin")}
                </span>
              </p>
              <Link
                href={{
                  pathname: "/staff/permissions",
                  query: { role: role.role.toLowerCase() },
                }}
                className="inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t("editBuiltin")}
              </Link>
            </li>
          );
        })}
        {customRoles.map((role) => (
          <li
            key={role.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-base font-medium break-words">
                <Users aria-hidden="true" className="size-4 text-primary" />
                {role.name}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {t("basedOn", { role: t(ROLE_KEYS[role.templateRole]) })}
                {" · "}
                {t("memberCount", { count: role.memberCount })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="size-11"
                disabled={readOnly}
                aria-label={`${t("edit")}: ${role.name}`}
                onClick={() => {
                  setActionError(null);
                  setForm(role);
                }}
              >
                <Pencil aria-hidden="true" className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                className="size-11"
                disabled={readOnly || deleteRole.isPending}
                aria-label={`${t("delete")}: ${role.name}`}
                onClick={() => setDeleting(role)}
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Dialog
        open={form !== null}
        onOpenChange={(open) => {
          if (!open) setForm(null);
        }}
      >
        {form !== null && (
          <RoleForm
            businessId={businessId}
            role={form === "new" ? null : form}
            roles={list.data}
            onDone={() => setForm(null)}
          />
        )}
      </Dialog>

      {deleting && (
        <div
          className="mt-4 rounded-2xl border border-destructive bg-destructive/10 p-4"
          role="alertdialog"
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
              className="min-h-11"
              onClick={confirmDelete}
              disabled={deleteRole.isPending}
            >
              {deleteRole.isPending ? t("submitting") : t("confirmDelete")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setDeleting(null)}
            >
              {t("cancelAction")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function RoleForm({
  businessId,
  role,
  roles,
  onDone,
}: {
  businessId: string | null;
  /** Null creates a role. */
  role: CustomRole | null;
  roles: ListRolesResponse;
  onDone: () => void;
}) {
  const t = useTranslations("RolesSection");
  const catalog = useGetPermissionCatalog({ businessId });
  const createRole = useCreateRole({ businessId });
  const updateRole = useUpdateRole({ businessId });
  const [name, setName] = useState(role?.name ?? "");
  /* "" is blank, a built-in role key, or a custom role id to copy. */
  const [start, setStart] = useState("");
  const [permissions, setPermissions] = useState<PermissionKey[]>(
    role?.permissions ?? [],
  );
  const [enforce, setEnforce] = useState(role?.enforceWorkingHours ?? false);
  const [error, setError] = useState<string | null>(null);
  const pending = createRole.isPending || updateRole.isPending;

  const chooseStart = (value: string) => {
    setStart(value);
    const source =
      roles.builtInRoles.find((item) => item.role === value) ??
      roles.customRoles.find((item) => item.id === value);
    setPermissions([...(source?.permissions ?? [])]);
    setEnforce(source?.enforceWorkingHours ?? false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    const fields = {
      name: name.trim(),
      permissions,
      enforceWorkingHours: enforce,
    };
    const builtIn = roles.builtInRoles.find((item) => item.role === start);
    try {
      if (role) {
        await updateRole.mutateAsync({ roleId: role.id, input: fields });
      } else {
        await createRole.mutateAsync({
          ...fields,
          ...(builtIn
            ? { templateRole: builtIn.role }
            : start
              ? { copyFromRoleId: start }
              : { templateRole: null }),
        });
      }
      onDone();
    } catch (failure) {
      setError(
        t(errorStatus(failure) === 409 ? "errors.duplicate" : "errors.generic"),
      );
    }
  };

  return (
    <DialogContent
      closeLabel={t("cancelAction")}
      className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
    >
      <DialogHeader>
        <DialogTitle>{role ? t("editRole") : t("newRole")}</DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} className="min-w-0 space-y-4">
        <label className="block text-sm font-medium">
          {t("nameLabel")}
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={60}
            required
            className="mt-1 min-h-11 text-base"
          />
        </label>

        {!role && (
          <label className="block text-sm font-medium">
            {t("templateLabel")}
            <select
              value={start}
              onChange={(event) => chooseStart(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <option value="">{t("templateBlank")}</option>
              {roles.builtInRoles.map((item) => (
                <option key={item.role} value={item.role}>
                  {t(ROLE_KEYS[item.role])}
                </option>
              ))}
              {roles.customRoles.map((item) => (
                <option key={item.id} value={item.id}>
                  {t("copyOf", { name: item.name })}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">
            {t("permissionsLabel")}
          </legend>
          {catalog.data ? (
            <PermissionGroupAccordion
              items={catalog.data.permissions}
              selected={permissions}
              onToggle={(key) =>
                setPermissions((current) =>
                  current.includes(key)
                    ? current.filter((item) => item !== key)
                    : [...current, key],
                )
              }
              onSetMany={(keys, enabled) =>
                setPermissions((current) => {
                  const next = new Set(current);
                  for (const key of keys) {
                    if (enabled) next.add(key);
                    else next.delete(key);
                  }
                  return [...next];
                })
              }
              disabled={false}
              searchQuery=""
              defaultOpenFirst
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {catalog.isError ? t("errorBody") : t("loading")}
            </p>
          )}
        </fieldset>

        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enforce}
            onChange={(event) => setEnforce(event.target.checked)}
            className="size-5"
          />
          {t("enforceWorkingHours")}
        </label>

        {error && <Banner variant="error" title={error} />}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="min-h-11" disabled={pending}>
            {pending ? t("submitting") : t("save")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onDone}
          >
            {t("cancelAction")}
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}
