/*
 * Admin user administration workspace (Web PLAN 9R.3).
 *
 * This surface is intentionally business-scoped: the backend exposes user
 * creation and deactivation under a business, not as a global user directory.
 * The admin selects a business, reviews that business's member roster, and
 * performs audited create/deactivate actions. The one-time temporary password
 * is shown once in a dialog and is never persisted, logged, or placed in a URL.
 */
"use client";

import { ArrowRight, Building2, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/responsive-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import type { ApiClient } from "@/lib/api/client";
import type {
  AdminBusinessMember,
  AdminCreateUserRequest,
} from "@/lib/api/types";
import type { SessionManager } from "@/lib/session/session";
import { useAdminBusiness } from "../hooks/use-admin-business";
import { useAdminBusinesses } from "../hooks/use-admin-businesses";
import { useAdminCreateUser } from "../hooks/use-admin-create-user";
import { useAdminDeactivateUser } from "../hooks/use-admin-deactivate-user";

type UserAction = "create" | "deactivate" | null;

export function AdminUsersPageContent({
  client,
  manager,
}: {
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminUsers");
  const businessesQuery = useAdminBusinesses({ client, manager, limit: 100 });
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("");
  const selectedBusiness =
    businessesQuery.data?.data.find(
      (business) => business.businessId === selectedBusinessId,
    ) ?? null;

  const businessQuery = useAdminBusiness(selectedBusinessId || null, {
    client,
    manager,
  });
  const createUser = useAdminCreateUser({ client, manager });
  const deactivateUser = useAdminDeactivateUser({ client, manager });

  const [userAction, setUserAction] = useState<UserAction>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] =
    useState<AdminCreateUserRequest["role"]>("CASHIER");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(
    null,
  );

  const businesses = businessesQuery.data?.data ?? [];
  const members = businessQuery.data?.members ?? [];

  const openCreate = () => {
    setReason("");
    setReasonError(false);
    setUserName("");
    setUserEmail("");
    setUserRole("CASHIER");
    setSelectedUserId(null);
    setUserAction("create");
  };

  const openDeactivate = (userId: string) => {
    setReason("");
    setReasonError(false);
    setSelectedUserId(userId);
    setUserAction("deactivate");
  };

  const closeActionDialog = () => {
    if (createUser.isPending || deactivateUser.isPending) return;
    setUserAction(null);
  };

  const submitUserAction = async () => {
    const trimmedReason = reason.trim();
    const trimmedName = userName.trim();
    const trimmedEmail = userEmail.trim().toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    if (
      userAction === "create" &&
      (!selectedBusinessId ||
        !trimmedName ||
        trimmedName.length > 120 ||
        !validEmail ||
        !trimmedReason ||
        trimmedReason.length > 500)
    ) {
      setReasonError(true);
      return;
    }

    if (
      userAction === "deactivate" &&
      (!selectedBusinessId ||
        !selectedUserId ||
        !trimmedReason ||
        trimmedReason.length > 500)
    ) {
      setReasonError(true);
      return;
    }

    setReasonError(false);
    try {
      if (userAction === "create") {
        const response = await createUser.mutateAsync({
          businessId: selectedBusinessId,
          name: trimmedName,
          email: trimmedEmail,
          role: userRole,
          reason: trimmedReason,
        });
        setTemporaryPassword(response.temporaryPassword);
      } else if (userAction === "deactivate" && selectedUserId) {
        await deactivateUser.mutateAsync({
          businessId: selectedBusinessId,
          userId: selectedUserId,
          reason: trimmedReason,
        });
        setUserAction(null);
      }
    } catch {
      // The mutation state renders the localized failure message in the dialog.
    }
  };

  const memberColumns: ResponsiveColumn<AdminBusinessMember>[] = [
    {
      id: "name",
      header: t("memberColumns.name"),
      cell: (member) => (
        <span className="font-medium break-words">{member.userName}</span>
      ),
    },
    {
      id: "email",
      header: t("memberColumns.email"),
      cell: (member) => (
        <span className="break-all text-muted-foreground">
          {member.userEmail}
        </span>
      ),
    },
    {
      id: "role",
      header: t("memberColumns.role"),
      cell: (member) => t(`roles.${member.role}`),
    },
    {
      id: "status",
      header: t("memberColumns.status"),
      cell: (member) => (
        <span
          className={
            member.isActive
              ? "inline-flex items-center rounded-md bg-status-free/15 px-2 py-1 text-sm font-medium text-status-free"
              : "inline-flex items-center rounded-md bg-status-readonly/15 px-2 py-1 text-sm font-medium text-status-readonly"
          }
        >
          {member.isActive ? t("memberActive") : t("memberInactive")}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("memberColumns.actions"),
      cell: (member) =>
        member.isActive && member.role !== "OWNER" ? (
          <Button
            type="button"
            variant="outline"
            className="touch-target"
            onClick={() => openDeactivate(member.userId)}
          >
            {t("deactivateAction")}
          </Button>
        ) : null,
    },
  ];

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="min-w-0">
        <h1 className="text-2xl font-semibold break-words sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 max-w-prose text-base break-words text-muted-foreground">
          {t("subtitle")}
        </p>
      </header>

      <section className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="grid gap-2">
            <label htmlFor="admin-user-business" className="font-medium">
              {t("selectBusinessLabel")}
            </label>
            {businessesQuery.isLoading ? (
              <Skeleton className="h-11 w-full max-w-xl rounded-lg" />
            ) : (
              <select
                id="admin-user-business"
                value={selectedBusinessId}
                onChange={(event) => {
                  setSelectedBusinessId(event.target.value);
                  setUserAction(null);
                  setTemporaryPassword(null);
                }}
                className="min-h-11 w-full max-w-xl rounded-lg border bg-background px-3 text-base"
              >
                <option value="">{t("selectBusinessPlaceholder")}</option>
                {businesses.map((business) => (
                  <option key={business.businessId} value={business.businessId}>
                    {business.businessName}
                  </option>
                ))}
              </select>
            )}
          </div>
          {selectedBusinessId && (
            <Link
              href={`/admin/businesses/${selectedBusinessId}`}
              className="touch-target inline-flex items-center gap-2 rounded-lg px-2 text-base font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span>{t("openBusiness")}</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          )}
        </div>

        {businessesQuery.isError && (
          <div className="mt-4">
            <Banner variant="error" title={t("businessesErrorTitle")}>
              <div className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void businessesQuery.refetch()}
                >
                  {t("retry")}
                </Button>
              </div>
            </Banner>
          </div>
        )}

        {!businessesQuery.isLoading &&
          !businessesQuery.isError &&
          businesses.length === 0 && (
            <div className="mt-4">
              <EmptyState
                icon={Building2}
                title={t("emptyBusinessesTitle")}
                description={t("emptyBusinessesDescription")}
              />
            </div>
          )}
      </section>

      {!selectedBusinessId && businesses.length > 0 && (
        <EmptyState
          icon={Users}
          title={t("selectedBusinessTitle")}
          description={t("selectBusinessPlaceholder")}
        />
      )}

      {selectedBusinessId && (
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold break-words">
                {t("membersTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedBusiness?.businessName ?? t("loadingMembers")}
              </p>
            </div>
            <Button type="button" onClick={openCreate}>
              <UserPlus aria-hidden="true" className="size-4" />
              {t("createUserAction")}
            </Button>
          </div>

          {businessQuery.isLoading && (
            <div
              role="status"
              aria-label={t("loadingMembers")}
              className="flex flex-col gap-3"
            >
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          )}

          {businessQuery.isError && (
            <Banner variant="error" title={t("membersErrorTitle")}>
              <div className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void businessQuery.refetch()}
                >
                  {t("retry")}
                </Button>
              </div>
            </Banner>
          )}

          {!businessQuery.isLoading && !businessQuery.isError && (
            <ResponsiveTable
              rows={members}
              columns={memberColumns}
              rowKey={(member) => member.userId}
              caption={t("membersCaption")}
              emptyState={
                <EmptyState
                  icon={Users}
                  title={t("membersEmptyTitle")}
                  description={t("membersEmptyDescription")}
                />
              }
            />
          )}
        </section>
      )}

      <Dialog
        open={userAction !== null}
        onOpenChange={(open) => {
          if (!open) closeActionDialog();
        }}
      >
        <DialogContent closeLabel={t("closeDialog")}>
          <DialogHeader>
            <DialogTitle>
              {userAction === "create"
                ? t("createUserDialogTitle")
                : t("deactivateUserDialogTitle")}
            </DialogTitle>
            <DialogDescription>
              {userAction === "create"
                ? t("createUserDialogDescription")
                : t("deactivateUserDialogDescription")}
            </DialogDescription>
          </DialogHeader>

          {userAction === "create" && (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <label htmlFor="admin-users-name" className="font-medium">
                  {t("userNameLabel")}
                </label>
                <input
                  id="admin-users-name"
                  value={userName}
                  maxLength={120}
                  onChange={(event) => setUserName(event.target.value)}
                  className="h-11 rounded-lg border bg-background px-3"
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="admin-users-email" className="font-medium">
                  {t("userEmailLabel")}
                </label>
                <input
                  id="admin-users-email"
                  type="email"
                  value={userEmail}
                  maxLength={254}
                  onChange={(event) => setUserEmail(event.target.value)}
                  className="h-11 rounded-lg border bg-background px-3"
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="admin-users-role" className="font-medium">
                  {t("userRoleLabel")}
                </label>
                <select
                  id="admin-users-role"
                  value={userRole}
                  onChange={(event) =>
                    setUserRole(
                      event.target.value as AdminCreateUserRequest["role"],
                    )
                  }
                  className="h-11 rounded-lg border bg-background px-3"
                >
                  <option value="MANAGER">{t("roles.MANAGER")}</option>
                  <option value="CASHIER">{t("roles.CASHIER")}</option>
                  <option value="WAITER">{t("roles.WAITER")}</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid gap-2">
            <label htmlFor="admin-users-reason" className="font-medium">
              {t("reasonLabel")}
            </label>
            <Textarea
              id="admin-users-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={reasonError}
              placeholder={t("reasonPlaceholder")}
            />
            {reasonError && (
              <p className="text-sm text-destructive">
                {t("userValidationError")}
              </p>
            )}
            {(createUser.isError || deactivateUser.isError) && (
              <p className="text-sm text-destructive">
                {t("userMutationError")}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={createUser.isPending || deactivateUser.isPending}
              onClick={closeActionDialog}
            >
              {t("cancelAction")}
            </Button>
            <Button
              type="button"
              variant={userAction === "deactivate" ? "destructive" : "default"}
              disabled={createUser.isPending || deactivateUser.isPending}
              onClick={() => void submitUserAction()}
            >
              {createUser.isPending || deactivateUser.isPending
                ? t("submitting")
                : userAction === "create"
                  ? t("confirmCreateUserAction")
                  : t("confirmDeactivateUserAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={temporaryPassword !== null}
        onOpenChange={(open) => {
          if (!open) {
            setTemporaryPassword(null);
            setUserAction(null);
          }
        }}
      >
        <DialogContent closeLabel={t("closeDialog")}>
          <DialogHeader>
            <DialogTitle>{t("temporaryPasswordTitle")}</DialogTitle>
            <DialogDescription>
              {t("temporaryPasswordDescription")}
            </DialogDescription>
          </DialogHeader>
          <p className="select-all rounded-xl border bg-muted p-4 text-center font-mono text-lg font-semibold">
            {temporaryPassword}
          </p>
          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                setTemporaryPassword(null);
                setUserAction(null);
              }}
            >
              {t("temporaryPasswordDone")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
