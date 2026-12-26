/*
 * Admin business detail workspace (Web PLAN 9.2).
 *
 * Reads `GET /v1/admin/businesses/{businessId}` and displays the business
 * name, status, closedAt timestamp (if closed), and full member roster
 * (name, email, role, active state) using `ResponsiveTable`.
 */
"use client";

import { ArrowLeft, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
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
import { ApiError, type ApiClient } from "@/lib/api/client";
import type {
  AdminBusinessMember,
  AdminCreateUserRequest,
} from "@/lib/api/types";
import type { SessionManager } from "@/lib/session/session";
import { useAdminBusiness } from "../hooks/use-admin-business";
import { useAdminCloseBusiness } from "../hooks/use-admin-close-business";
import { useAdminReopenBusiness } from "../hooks/use-admin-reopen-business";
import { useAdminCreateUser } from "../hooks/use-admin-create-user";
import { useAdminDeactivateUser } from "../hooks/use-admin-deactivate-user";
import {
  AdminBusinessStatusBadge,
  getClosedAtIso,
} from "./admin-business-status-badge";
import { AdminNotificationLog } from "./admin-notification-log";
import { AdminSubscriptionPanel } from "./admin-subscription-panel";

export function AdminBusinessDetailContent({
  businessId,
  client,
  manager,
}: {
  businessId: string;
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminBusinesses");
  const format = useFormatter();
  const query = useAdminBusiness(businessId, { client, manager });
  const closeBusiness = useAdminCloseBusiness({ client, manager });
  const reopenBusiness = useAdminReopenBusiness({ client, manager });
  const createUser = useAdminCreateUser({ client, manager });
  const deactivateUser = useAdminDeactivateUser({ client, manager });
  const [lifecycleAction, setLifecycleAction] = useState<
    "close" | "reopen" | null
  >(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [userAction, setUserAction] = useState<"create" | "deactivate" | null>(
    null,
  );
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] =
    useState<AdminCreateUserRequest["role"]>("CASHIER");
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(
    null,
  );

  const isNotFound =
    query.error instanceof ApiError && query.error.status === 404;

  const memberColumns: ResponsiveColumn<AdminBusinessMember>[] = [
    {
      id: "name",
      header: t("detail.memberColumns.name"),
      cell: (member) => (
        <span className="font-medium break-words">{member.userName}</span>
      ),
    },
    {
      id: "email",
      header: t("detail.memberColumns.email"),
      cell: (member) => (
        <span className="break-all text-muted-foreground">
          {member.userEmail}
        </span>
      ),
    },
    {
      id: "role",
      header: t("detail.memberColumns.role"),
      cell: (member) => t(`roles.${member.role}`),
    },
    {
      id: "active",
      header: t("detail.memberColumns.status"),
      cell: (member) => (
        <span
          className={
            member.isActive
              ? "inline-flex items-center rounded-md bg-status-free/15 px-2 py-1 text-sm font-medium text-status-free"
              : "inline-flex items-center rounded-md bg-status-readonly/15 px-2 py-1 text-sm font-medium text-status-readonly"
          }
        >
          {member.isActive
            ? t("detail.memberActive")
            : t("detail.memberInactive")}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("detail.memberColumns.actions"),
      cell: (member) =>
        member.isActive && member.role !== "OWNER" ? (
          <Button
            type="button"
            variant="outline"
            className="touch-target"
            onClick={() => {
              setSelectedUserId(member.userId);
              setReason("");
              setReasonError(false);
              setUserAction("deactivate");
            }}
          >
            {t("detail.deactivateAction")}
          </Button>
        ) : null,
    },
  ];

  const business = query.data;
  const closedAtIso = business ? getClosedAtIso(business.closedAt) : null;
  const isClosed = Boolean(closedAtIso);
  const lifecycleMutation =
    lifecycleAction === "close" ? closeBusiness : reopenBusiness;

  const openLifecycleDialog = (action: "close" | "reopen") => {
    setReason("");
    setReasonError(false);
    setLifecycleAction(action);
  };

  const submitLifecycle = async () => {
    const trimmedReason = reason.trim();
    if (!trimmedReason || trimmedReason.length > 500) {
      setReasonError(true);
      return;
    }
    setReasonError(false);
    try {
      await lifecycleMutation.mutateAsync({
        businessId,
        reason: trimmedReason,
      });
      setLifecycleAction(null);
    } catch {
      // The mutation state renders the localized failure message in the dialog.
    }
  };

  const submitUser = async () => {
    const trimmedName = userName.trim();
    const trimmedEmail = userEmail.trim().toLowerCase();
    const trimmedReason = reason.trim();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    if (
      userAction === "create" &&
      (!trimmedName ||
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
      (!selectedUserId || !trimmedReason || trimmedReason.length > 500)
    ) {
      setReasonError(true);
      return;
    }
    setReasonError(false);
    try {
      if (userAction === "create") {
        const response = await createUser.mutateAsync({
          businessId,
          name: trimmedName,
          email: trimmedEmail,
          role: userRole,
          reason: trimmedReason,
        });
        setTemporaryPassword(response.temporaryPassword);
      } else if (selectedUserId) {
        await deactivateUser.mutateAsync({
          businessId,
          userId: selectedUserId,
          reason: trimmedReason,
        });
        setUserAction(null);
      }
    } catch {
      // The mutation state renders the localized failure message in the dialog.
    }
  };

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex items-center">
        <Link
          href="/admin/businesses"
          className="touch-target inline-flex items-center gap-2 rounded-lg px-2 text-base font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-5 shrink-0" />
          <span>{t("detail.backToList")}</span>
        </Link>
      </div>

      {query.isLoading && (
        <div
          role="status"
          aria-label={t("detail.loading")}
          className="flex flex-col gap-4"
        >
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      )}

      {query.isError && (
        <Banner
          variant="error"
          title={
            isNotFound ? t("detail.notFoundTitle") : t("detail.errorTitle")
          }
          description={isNotFound ? t("detail.notFoundDescription") : undefined}
        >
          {!isNotFound && (
            <div className="mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void query.refetch()}
              >
                {t("list.retry")}
              </Button>
            </div>
          )}
        </Banner>
      )}

      {business && (
        <>
          <section className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold break-words sm:text-3xl">
                  {business.businessName}
                </h1>
                <p className="mt-1 text-sm break-all text-muted-foreground">
                  {business.businessId}
                </p>
              </div>
              <div className="shrink-0">
                <AdminBusinessStatusBadge
                  status={business.status}
                  closedAt={business.closedAt}
                />
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">
                  {t("detail.memberCountLabel")}
                </dt>
                <dd className="mt-1 text-lg font-medium">
                  {business.members.length}
                </dd>
              </div>
              {closedAtIso && (
                <div>
                  <dt className="text-sm text-muted-foreground">
                    {t("detail.closedAtLabel")}
                  </dt>
                  <dd className="mt-1 text-base font-medium">
                    {format.dateTime(new Date(closedAtIso), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-6 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:justify-end">
              {isClosed ? (
                <Button
                  type="button"
                  onClick={() => openLifecycleDialog("reopen")}
                >
                  {t("detail.reopenAction")}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => openLifecycleDialog("close")}
                >
                  {t("detail.closeAction")}
                </Button>
              )}
            </div>
          </section>

          <section className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-semibold">
                {t("detail.membersTitle")}
              </h2>
              {!isClosed && (
                <Button
                  type="button"
                  onClick={() => {
                    setReason("");
                    setReasonError(false);
                    setUserName("");
                    setUserEmail("");
                    setUserRole("CASHIER");
                    setUserAction("create");
                  }}
                >
                  <UserPlus aria-hidden="true" className="size-4" />
                  {t("detail.createUserAction")}
                </Button>
              )}
            </div>
            <ResponsiveTable
              rows={business.members}
              columns={memberColumns}
              rowKey={(member) => member.userId}
              caption={t("detail.membersCaption")}
              emptyState={
                <EmptyState
                  icon={Users}
                  title={t("detail.emptyMembersTitle")}
                  description={t("detail.emptyMembersDescription")}
                />
              }
            />
          </section>

          <AdminSubscriptionPanel
            businessId={businessId}
            closed={isClosed}
            client={client}
            manager={manager}
          />

          <AdminNotificationLog
            businessId={businessId}
            client={client}
            manager={manager}
          />
        </>
      )}

      <Dialog
        open={lifecycleAction !== null}
        onOpenChange={(open) => {
          if (!open && !lifecycleMutation.isPending) setLifecycleAction(null);
        }}
      >
        <DialogContent closeLabel={t("detail.closeDialog")}>
          <DialogHeader>
            <DialogTitle>
              {lifecycleAction === "close"
                ? t("detail.closeDialogTitle")
                : t("detail.reopenDialogTitle")}
            </DialogTitle>
            <DialogDescription>
              {lifecycleAction === "close"
                ? t("detail.closeDialogDescription")
                : t("detail.reopenDialogDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <label
              htmlFor="admin-business-lifecycle-reason"
              className="font-medium"
            >
              {t("detail.reasonLabel")}
            </label>
            <Textarea
              id="admin-business-lifecycle-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={reasonError}
              aria-describedby={
                reasonError ? "admin-business-reason-error" : undefined
              }
              placeholder={t("detail.reasonPlaceholder")}
            />
            {reasonError && (
              <p
                id="admin-business-reason-error"
                className="text-sm text-destructive"
              >
                {t("detail.reasonError")}
              </p>
            )}
            {lifecycleMutation.isError && (
              <p className="text-sm text-destructive">
                {t("detail.mutationError")}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={lifecycleMutation.isPending}
              onClick={() => setLifecycleAction(null)}
            >
              {t("detail.cancelAction")}
            </Button>
            <Button
              type="button"
              variant={lifecycleAction === "close" ? "destructive" : "default"}
              disabled={lifecycleMutation.isPending}
              onClick={() => void submitLifecycle()}
            >
              {lifecycleMutation.isPending
                ? t("detail.submitting")
                : lifecycleAction === "close"
                  ? t("detail.confirmCloseAction")
                  : t("detail.confirmReopenAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={userAction !== null}
        onOpenChange={(open) => {
          if (!open && !createUser.isPending && !deactivateUser.isPending) {
            setUserAction(null);
          }
        }}
      >
        <DialogContent closeLabel={t("detail.closeDialog")}>
          <DialogHeader>
            <DialogTitle>
              {userAction === "create"
                ? t("detail.createUserDialogTitle")
                : t("detail.deactivateUserDialogTitle")}
            </DialogTitle>
            <DialogDescription>
              {userAction === "create"
                ? t("detail.createUserDialogDescription")
                : t("detail.deactivateUserDialogDescription")}
            </DialogDescription>
          </DialogHeader>
          {userAction === "create" && (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <label htmlFor="admin-user-name" className="font-medium">
                  {t("detail.userNameLabel")}
                </label>
                <input
                  id="admin-user-name"
                  value={userName}
                  maxLength={120}
                  onChange={(event) => setUserName(event.target.value)}
                  className="h-11 rounded-lg border bg-background px-3"
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="admin-user-email" className="font-medium">
                  {t("detail.userEmailLabel")}
                </label>
                <input
                  id="admin-user-email"
                  type="email"
                  value={userEmail}
                  maxLength={254}
                  onChange={(event) => setUserEmail(event.target.value)}
                  className="h-11 rounded-lg border bg-background px-3"
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="admin-user-role" className="font-medium">
                  {t("detail.userRoleLabel")}
                </label>
                <select
                  id="admin-user-role"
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
            <label htmlFor="admin-user-reason" className="font-medium">
              {t("detail.reasonLabel")}
            </label>
            <Textarea
              id="admin-user-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={reasonError}
            />
            {reasonError && (
              <p className="text-sm text-destructive">
                {t("detail.userValidationError")}
              </p>
            )}
            {(createUser.isError || deactivateUser.isError) && (
              <p className="text-sm text-destructive">
                {t("detail.userMutationError")}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={createUser.isPending || deactivateUser.isPending}
              onClick={() => setUserAction(null)}
            >
              {t("detail.cancelAction")}
            </Button>
            <Button
              type="button"
              variant={userAction === "deactivate" ? "destructive" : "default"}
              disabled={createUser.isPending || deactivateUser.isPending}
              onClick={() => void submitUser()}
            >
              {createUser.isPending || deactivateUser.isPending
                ? t("detail.submitting")
                : userAction === "create"
                  ? t("detail.confirmCreateUserAction")
                  : t("detail.confirmDeactivateUserAction")}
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
        <DialogContent closeLabel={t("detail.closeDialog")}>
          <DialogHeader>
            <DialogTitle>{t("detail.temporaryPasswordTitle")}</DialogTitle>
            <DialogDescription>
              {t("detail.temporaryPasswordDescription")}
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
              {t("detail.temporaryPasswordDone")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
