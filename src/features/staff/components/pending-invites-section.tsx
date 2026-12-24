/*
 * Owner-only list of pending staff invites under the invite share card
 * (Phase 19.3, backend 20.4). Codes are hashed server-side and never returned
 * in the list: losing a code means cancelling and creating a new invite.
 *
 * Cards on phones, a real table from `md`. Cancelling asks for confirmation
 * explaining that both the code and QR code stop working immediately, removes
 * the matching share card if shown, and handles 409 (already used) by
 * refreshing both pending invites and staff members.
 */
"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import type { PendingStaffInvite } from "@/lib/api/types";
import {
  useListStaffInvites,
  useRevokeStaffInvite,
} from "../hooks/staff-profile-hooks";
import { staffKeys } from "../keys";

function formatDate(dateStr: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
  }).format(new Date(dateStr));
}

export function PendingInvitesSection({
  businessId,
  activeInviteId,
  onInviteCancelled,
  readOnly = false,
}: {
  businessId: string | null;
  activeInviteId: string | null;
  onInviteCancelled: (inviteId: string) => void;
  readOnly?: boolean;
}) {
  const t = useTranslations("StaffPage.pendingInvites");
  const tRoles = useTranslations("StaffPage.roles");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [loadedPages, setLoadedPages] = useState<PendingStaffInvite[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const query = useListStaffInvites({
    businessId,
    limit: 20,
    cursor,
    enabled: Boolean(businessId),
  });
  const revoke = useRevokeStaffInvite({ businessId });

  const currentItems = query.data?.data ?? [];
  const items = cursor
    ? [
        ...loadedPages,
        ...currentItems.filter(
          (item) => !loadedPages.some((prev) => prev.id === item.id),
        ),
      ]
    : currentItems;
  const nextCursor = query.data?.meta.nextCursor ?? null;

  const handleLoadMore = () => {
    if (!nextCursor) return;
    setLoadedPages(items);
    setCursor(nextCursor);
  };

  const handleConfirmCancel = async (inviteId: string) => {
    setActionError(null);
    try {
      await revoke.mutateAsync(inviteId);
      setLoadedPages((prev) => prev.filter((item) => item.id !== inviteId));
      if (inviteId === activeInviteId) {
        onInviteCancelled(inviteId);
      }
      setConfirmId(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setActionError(t("alreadyUsed"));
        void queryClient.invalidateQueries({
          queryKey: staffKeys.all(businessId),
        });
        setLoadedPages([]);
        setCursor(undefined);
        if (inviteId === activeInviteId) {
          onInviteCancelled(inviteId);
        }
      } else {
        setActionError(t("cancelFailed"));
      }
      setConfirmId(null);
    }
  };

  const roleLabel = (role: PendingStaffInvite["role"]) =>
    role === "CASHIER" ? tRoles("cashier") : tRoles("waiter");

  return (
    <div className="mt-6 min-w-0 border-t pt-6">
      <h3 className="text-lg font-semibold break-words">{t("title")}</h3>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        {t("body")}
      </p>

      {actionError && (
        <div className="mt-3">
          <Banner variant="error" title={actionError} />
        </div>
      )}

      {query.isLoading && items.length === 0 ? (
        <div className="mt-4">
          <PosOsLoader label={t("loading")} inline />
        </div>
      ) : query.isError ? (
        <div className="mt-4 flex flex-col gap-3">
          <Banner variant="error" title={t("error")} />
          <div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void query.refetch()}
            >
              {t("retry")}
            </Button>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed p-4 text-base text-muted-foreground">
          {t("empty")}
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <ul className="mt-4 flex flex-col gap-3 md:hidden">
            {items.map((invite) => (
              <li
                key={invite.id}
                className="min-w-0 rounded-2xl border bg-background p-4"
              >
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {roleLabel(invite.role)}
                  </span>
                  <span className="text-sm text-muted-foreground break-words">
                    {invite.createdByName}
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">
                      {t("columns.createdAt")}
                    </dt>
                    <dd>{formatDate(invite.createdAt, locale)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">
                      {t("columns.expiresAt")}
                    </dt>
                    <dd>{formatDate(invite.expiresAt, locale)}</dd>
                  </div>
                </dl>
                {!readOnly && (
                  <div className="mt-4">
                    {confirmId === invite.id ? (
                      <div
                        className="flex flex-col gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                        role="alertdialog"
                        aria-label={t("confirmTitle")}
                      >
                        <p className="text-sm font-semibold">
                          {t("confirmTitle")}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {t("confirmBody")}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="destructive"
                            size="lg"
                            disabled={revoke.isPending}
                            onClick={() => void handleConfirmCancel(invite.id)}
                          >
                            {revoke.isPending
                              ? t("cancelling")
                              : t("confirmAction")}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            disabled={revoke.isPending}
                            onClick={() => setConfirmId(null)}
                          >
                            {t("keepAction")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="w-full"
                        onClick={() => {
                          setActionError(null);
                          setConfirmId(invite.id);
                        }}
                      >
                        {t("cancelAction")}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>

          {/* Tablet / desktop table */}
          <div className="relative mt-4 hidden overflow-x-auto rounded-2xl border md:block">
            <table className="w-full min-w-0 text-left text-sm">
              <thead>
                <tr className="border-b bg-accent/50">
                  <th
                    scope="col"
                    className="px-4 py-3 font-semibold text-muted-foreground"
                  >
                    {t("columns.role")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-semibold text-muted-foreground"
                  >
                    {t("columns.createdBy")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-semibold text-muted-foreground"
                  >
                    {t("columns.createdAt")}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-semibold text-muted-foreground"
                  >
                    {t("columns.expiresAt")}
                  </th>
                  {!readOnly && (
                    <th
                      scope="col"
                      className="px-4 py-3 font-semibold text-muted-foreground"
                    >
                      {t("columns.actions")}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((invite) => (
                  <tr key={invite.id}>
                    <td className="px-4 py-3 font-medium">
                      {roleLabel(invite.role)}
                    </td>
                    <td className="px-4 py-3 break-words">
                      {invite.createdByName}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDate(invite.createdAt, locale)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDate(invite.expiresAt, locale)}
                    </td>
                    {!readOnly && (
                      <td className="px-4 py-3">
                        {confirmId === invite.id ? (
                          <div
                            className="flex flex-col gap-2"
                            role="alertdialog"
                            aria-label={t("confirmTitle")}
                          >
                            <p className="text-sm text-muted-foreground">
                              {t("confirmBody")}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="destructive"
                                size="lg"
                                disabled={revoke.isPending}
                                onClick={() =>
                                  void handleConfirmCancel(invite.id)
                                }
                              >
                                {revoke.isPending
                                  ? t("cancelling")
                                  : t("confirmAction")}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="lg"
                                disabled={revoke.isPending}
                                onClick={() => setConfirmId(null)}
                              >
                                {t("keepAction")}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            onClick={() => {
                              setActionError(null);
                              setConfirmId(invite.id);
                            }}
                          >
                            {t("cancelAction")}
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {nextCursor && (
            <div className="mt-4">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={query.isFetching}
                onClick={handleLoadMore}
              >
                {t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
