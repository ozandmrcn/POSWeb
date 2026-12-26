/*
 * Subscription history and the audited manual actions of one business, shared
 * by the business detail and the subscriptions workspace.
 */
"use client";

import { CalendarDays, History } from "lucide-react";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { ApiClient } from "@/lib/api/client";
import type { AdminSubscriptionHistoryItem } from "@/lib/api/types";
import type { SessionManager } from "@/lib/session/session";
import { useAdminSubscriptionHistory } from "../hooks/use-admin-subscription-history";
import {
  useAdminCancelSubscription,
  useAdminExtendSubscription,
  useAdminGrantSubscription,
  useAdminRevokeSubscription,
} from "../hooks/use-admin-subscription-mutations";

export function AdminSubscriptionPanel({
  businessId,
  closed,
  client,
  manager,
}: {
  businessId: string;
  /** A closed business only shows its history. */
  closed: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}) {
  const t = useTranslations("AdminBusinesses");
  const format = useFormatter();
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [previousHistory, setPreviousHistory] = useState<
    AdminSubscriptionHistoryItem[]
  >([]);
  const subscriptionHistory = useAdminSubscriptionHistory(businessId, {
    client,
    manager,
    cursor: historyCursor,
  });
  const grantSubscription = useAdminGrantSubscription({ client, manager });
  const extendSubscription = useAdminExtendSubscription({ client, manager });
  const revokeSubscription = useAdminRevokeSubscription({ client, manager });
  const cancelSubscription = useAdminCancelSubscription({ client, manager });
  const [subscriptionAction, setSubscriptionAction] = useState<
    "grant" | "extend" | "revoke" | "cancel" | null
  >(null);
  const [durationDays, setDurationDays] = useState("30");
  const [replaceSubscription, setReplaceSubscription] = useState(false);
  const history = [
    ...previousHistory,
    ...(subscriptionHistory.data?.data ?? []),
  ];
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);

  const subscriptionMutation =
    subscriptionAction === "grant"
      ? grantSubscription
      : subscriptionAction === "extend"
        ? extendSubscription
        : subscriptionAction === "revoke"
          ? revokeSubscription
          : cancelSubscription;

  const openSubscriptionDialog = (
    action: "grant" | "extend" | "revoke" | "cancel",
  ) => {
    setSubscriptionAction(action);
    setReason("");
    setReasonError(false);
    setDurationDays("30");
    setReplaceSubscription(false);
  };

  const submitSubscription = async () => {
    const trimmedReason = reason.trim();
    const parsedDuration = Number(durationDays);
    const needsDuration =
      subscriptionAction === "grant" || subscriptionAction === "extend";
    if (
      !trimmedReason ||
      trimmedReason.length > 500 ||
      (needsDuration &&
        (!Number.isInteger(parsedDuration) ||
          parsedDuration < 1 ||
          parsedDuration > 3650))
    ) {
      setReasonError(true);
      return;
    }
    setReasonError(false);
    try {
      if (subscriptionAction === "grant") {
        await grantSubscription.mutateAsync({
          businessId,
          durationDays: parsedDuration,
          reason: trimmedReason,
          replace: replaceSubscription,
        });
      } else if (subscriptionAction === "extend") {
        await extendSubscription.mutateAsync({
          businessId,
          durationDays: parsedDuration,
          reason: trimmedReason,
        });
      } else if (subscriptionAction === "revoke") {
        await revokeSubscription.mutateAsync({
          businessId,
          reason: trimmedReason,
        });
      } else {
        await cancelSubscription.mutateAsync({
          businessId,
          reason: trimmedReason,
        });
      }
      setSubscriptionAction(null);
      setHistoryCursor(null);
      setPreviousHistory([]);
    } catch {
      // The mutation state renders the localized failure message in the dialog.
    }
  };

  return (
    <>
      <section className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <History aria-hidden="true" className="size-5 text-primary" />
              <h2 className="text-xl font-semibold">
                {t("detail.subscriptionTitle")}
              </h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("detail.subscriptionDescription")}
            </p>
          </div>
          {!closed && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => openSubscriptionDialog("grant")}
              >
                {t("detail.grantAction")}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => openSubscriptionDialog("extend")}
              >
                {t("detail.extendAction")}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => openSubscriptionDialog("cancel")}
              >
                {t("detail.cancelSubscriptionAction")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => openSubscriptionDialog("revoke")}
              >
                {t("detail.revokeAction")}
              </Button>
            </div>
          )}
        </div>
        {subscriptionHistory.isLoading && (
          <p role="status" className="mt-6 text-sm text-muted-foreground">
            {t("detail.subscriptionLoading")}
          </p>
        )}
        {subscriptionHistory.isError && (
          <p className="mt-6 text-sm text-destructive">
            {t("detail.subscriptionError")}
          </p>
        )}
        {!subscriptionHistory.isLoading &&
          !subscriptionHistory.isError &&
          history.length === 0 && (
            <p className="mt-6 text-sm text-muted-foreground">
              {t("detail.subscriptionEmpty")}
            </p>
          )}
        {history.length > 0 && (
          <div className="mt-6 overflow-hidden rounded-xl border">
            <div className="divide-y">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <CalendarDays
                      aria-hidden="true"
                      className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                    />
                    <div className="min-w-0">
                      <p className="font-medium">
                        {item.source === "MANUAL"
                          ? t("detail.sources.MANUAL")
                          : item.planCode}{" "}
                        · {t(`status.${item.status}`)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.source !== "MANUAL" &&
                          `${t(`detail.sources.${item.source}`)} · `}
                        {t("detail.periodEnd")}{" "}
                        {format.dateTime(new Date(item.currentPeriodEnd), {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {format.dateTime(new Date(item.createdAt), {
                      dateStyle: "medium",
                    })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
        {subscriptionHistory.data?.meta.hasMore && (
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            disabled={subscriptionHistory.isFetching}
            onClick={() => {
              const nextCursor = subscriptionHistory.data?.meta.nextCursor;
              if (typeof nextCursor !== "string") return;
              setPreviousHistory(history);
              setHistoryCursor(nextCursor);
            }}
          >
            {subscriptionHistory.isFetching
              ? t("detail.subscriptionLoadingMore")
              : t("detail.subscriptionLoadMore")}
          </Button>
        )}
      </section>

      <Dialog
        open={subscriptionAction !== null}
        onOpenChange={(open) => {
          if (!open && !subscriptionMutation.isPending)
            setSubscriptionAction(null);
        }}
      >
        <DialogContent closeLabel={t("detail.closeDialog")}>
          <DialogHeader>
            <DialogTitle>
              {subscriptionAction
                ? t(`detail.subscriptionDialogs.${subscriptionAction}.title`)
                : ""}
            </DialogTitle>
            <DialogDescription>
              {subscriptionAction
                ? t(
                    `detail.subscriptionDialogs.${subscriptionAction}.description`,
                  )
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {(subscriptionAction === "grant" ||
              subscriptionAction === "extend") && (
              <div className="grid gap-2">
                <label
                  htmlFor="admin-subscription-duration"
                  className="font-medium"
                >
                  {t("detail.durationLabel")}
                </label>
                <input
                  id="admin-subscription-duration"
                  type="number"
                  min={1}
                  max={3650}
                  value={durationDays}
                  onChange={(event) => setDurationDays(event.target.value)}
                  className="h-11 rounded-lg border bg-background px-3"
                />
                {subscriptionAction === "grant" && (
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={replaceSubscription}
                      onChange={(event) =>
                        setReplaceSubscription(event.target.checked)
                      }
                    />
                    {t("detail.replaceLabel")}
                  </label>
                )}
                {subscriptionAction === "grant" && (
                  <p className="text-sm text-muted-foreground">
                    {t("detail.replaceDescription")}
                  </p>
                )}
              </div>
            )}
            <div className="grid gap-2">
              <label
                htmlFor="admin-subscription-reason"
                className="font-medium"
              >
                {t("detail.reasonLabel")}
              </label>
              <Textarea
                id="admin-subscription-reason"
                value={reason}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                aria-invalid={reasonError}
              />
              {reasonError && (
                <p className="text-sm text-destructive">
                  {t("detail.subscriptionValidationError")}
                </p>
              )}
              {subscriptionMutation.isError && (
                <p className="text-sm text-destructive">
                  {t("detail.subscriptionMutationError")}
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={subscriptionMutation.isPending}
              onClick={() => setSubscriptionAction(null)}
            >
              {t("detail.cancelAction")}
            </Button>
            <Button
              type="button"
              variant={
                subscriptionAction === "revoke" ? "destructive" : "default"
              }
              disabled={subscriptionMutation.isPending}
              onClick={() => void submitSubscription()}
            >
              {subscriptionMutation.isPending
                ? t("detail.submitting")
                : t("detail.confirmSubscriptionAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
