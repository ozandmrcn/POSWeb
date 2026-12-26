/*
 * Client-side POS route and access guard (Web PLAN 3.5).
 *
 * The refresh token is httpOnly, so the browser cannot make a reliable route
 * decision before SessionManager restores the access token. This guard waits
 * for that in-memory state, reads the backend-owned `/v1/auth/me` context,
 * then keeps claim-less users in the workspace setup screen. Business status
 * is the available public access signal in the current OpenAPI contract:
 * ACTIVE is full access, CANCELLED/EXPIRED are read-only, and
 * PENDING_PAYMENT/PAST_DUE have no POS access. No tenant id or role is
 * accepted from the URL or client input.
 */
"use client";

import { syncPush } from "@/features/push/device";
import { StartWorkScreen } from "@/features/work/components/start-work-screen";
import { EndWorkButton } from "@/features/work/components/work-buttons";
import { OutsideHoursScreen } from "@/components/layout/outside-hours-screen";
import { useWorkStatus } from "@/features/work/hooks/use-work-status";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { Banner } from "@/components/banner";
import { AppShell } from "./app-shell";
import { PosOsLoader } from "./pos-os-loader";
import { useMe } from "@/features/auth/hooks/use-me";
import { useBillRealtime } from "@/features/bills/hooks/use-bill-realtime";
import {
  mayUser,
  type PermissionHolder,
} from "@/features/permissions/may-user";
import { useSessionState } from "@/lib/session/use-session-state";
import type { MeResponse, PermissionKey } from "@/lib/api/types";

export type PosAccessState = "FULL" | "READ_ONLY" | "NONE";

export function getPosAccessState(
  status: MeResponse["businessStatus"],
): PosAccessState {
  if (status === "CANCELLED" || status === "EXPIRED") return "READ_ONLY";
  if (status === "PENDING_PAYMENT" || status === "PAST_DUE") return "NONE";
  return "FULL";
}

export type PosRoleRequirement =
  "OWNER" | "OWNER_OR_CASHIER" | "STAFF" | "REQUESTS";

export function requiredRoleForPath(
  pathname: string,
): PosRoleRequirement | null {
  if (
    pathname === "/staff-workspace" ||
    pathname.startsWith("/staff-workspace/")
  )
    return "STAFF";
  if (pathname === "/requests" || pathname.startsWith("/requests/")) {
    return "REQUESTS";
  }
  if (pathname === "/staff" || pathname.startsWith("/staff/")) return "OWNER";
  if (pathname === "/subscription" || pathname.startsWith("/subscription/")) {
    return "OWNER";
  }
  if (
    pathname === "/reports" ||
    pathname.startsWith("/reports/") ||
    pathname === "/analytics" ||
    pathname.startsWith("/analytics/")
  ) {
    return "OWNER_OR_CASHIER";
  }
  return null;
}

export function requiredPermissionForPath(
  pathname: string,
): PermissionKey | null {
  if (pathname === "/tables" || pathname.startsWith("/tables/"))
    return "TABLES_READ";
  if (pathname === "/menu" || pathname.startsWith("/menu/"))
    return "CATALOG_READ";
  if (pathname === "/bills" || pathname.startsWith("/bills/"))
    return "BILLS_READ";
  if (pathname === "/orders" || pathname.startsWith("/orders/"))
    return "ORDERS_READ";
  if (pathname === "/table-codes") return "TABLES_WRITE";
  // Kiosks are the owner's; the backend refuses everyone else.
  if (pathname === "/kiosks") return "QR_MENUS_WRITE";
  if (pathname === "/messages" || pathname.startsWith("/messages/"))
    return "NOTIFICATIONS_SEND";
  if (pathname === "/stock" || pathname.startsWith("/stock/"))
    return "STOCK_READ";
  if (pathname.startsWith("/qr-menus/") && pathname.endsWith("/design"))
    return "QR_MENUS_DESIGN";
  if (pathname === "/qr-menus" || pathname.startsWith("/qr-menus/"))
    return "QR_MENUS_READ";
  if (pathname === "/requests" || pathname.startsWith("/requests/"))
    return "TABLE_REQUESTS_READ";
  if (
    pathname === "/reports" ||
    pathname.startsWith("/reports/") ||
    pathname === "/analytics" ||
    pathname.startsWith("/analytics/")
  ) {
    return "REPORTS_READ";
  }
  return null;
}

export function roleCanAccessPath(
  role: MeResponse["userRole"],
  requirement: PosRoleRequirement | null,
): boolean {
  if (!requirement) return true;
  if (requirement === "OWNER") return role === "OWNER";
  if (requirement === "STAFF")
    return role === "MANAGER" || role === "CASHIER" || role === "WAITER";
  if (requirement === "REQUESTS")
    return (
      role === "OWNER" ||
      role === "MANAGER" ||
      role === "CASHIER" ||
      role === "WAITER"
    );
  return role === "OWNER" || role === "MANAGER" || role === "CASHIER";
}

export function canAccessPath(me: PermissionHolder, pathname: string): boolean {
  if (!me) return false;
  const requiredRole = requiredRoleForPath(pathname);
  if (
    requiredRole === "OWNER" ||
    requiredRole === "STAFF" ||
    requiredRole === "REQUESTS"
  ) {
    if (!roleCanAccessPath(me.userRole ?? null, requiredRole)) return false;
  }
  const requiredPermission = requiredPermissionForPath(pathname);
  if (requiredPermission) return mayUser(me, requiredPermission);
  return roleCanAccessPath(me.userRole ?? null, requiredRole);
}

function isWorkspaceSetupPath(pathname: string) {
  return pathname === "/signed-in" || pathname.startsWith("/signed-in/");
}

export function isBillingPath(pathname: string) {
  return (
    pathname === "/subscription" ||
    pathname.startsWith("/subscription/") ||
    // Money owed stays reachable after the subscription ended.
    pathname === "/balances" ||
    pathname === "/payment" ||
    pathname.startsWith("/payment/")
  );
}

function isPaymentPath(pathname: string) {
  return pathname === "/payment" || pathname.startsWith("/payment/");
}

function GuardLoading() {
  const t = useTranslations("Auth.guard");
  return <PosOsLoader label={t("loading")} />;
}

function GuardError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("Auth.guard");
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 text-foreground">
      <section className="w-full max-w-md rounded-3xl border bg-card p-6 text-center shadow-sm sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-destructive">
          {t("errorTitle")}
        </p>
        <p className="mt-3 text-base text-muted-foreground">{t("errorBody")}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 min-h-12 rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("retry")}
        </button>
      </section>
    </main>
  );
}

export function PosRouteGuard({ children }: { children: ReactNode }) {
  const t = useTranslations("Auth.guard");
  const sessionState = useSessionState();
  const pathname = usePathname();
  const router = useRouter();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const activeBusinessId = (me.data?.businessId as string | null) ?? null;
  const activeAccess =
    activeBusinessId && me.data
      ? getPosAccessState(me.data.businessStatus)
      : null;

  // Owners are never limited by working hours.
  const work = useWorkStatus({
    businessId: activeBusinessId,
    enabled: signedIn && me.data?.userRole !== "OWNER",
  });

  // A push device belongs to the business it was registered in.
  const locale = useLocale();
  useEffect(() => {
    if (activeBusinessId) void syncPush(locale).catch(() => {});
  }, [activeBusinessId, locale]);

  useBillRealtime({
    businessId: activeBusinessId,
    userId: me.data?.userId ?? null,
    enabled:
      Boolean(activeBusinessId) &&
      activeAccess !== "NONE" &&
      !work.outside &&
      !work.shiftNotStarted,
  });

  useEffect(() => {
    if (sessionState.status === "signed-out") {
      router.replace("/login");
      return;
    }
    if (!signedIn || me.isLoading || me.isError || !me.data) return;

    if (!me.data.businessId && !isWorkspaceSetupPath(pathname)) {
      router.replace("/signed-in");
      return;
    }
    if (!me.data.businessId) return;

    if (!canAccessPath(me.data, pathname)) {
      router.replace("/dashboard");
      return;
    }

    if (
      getPosAccessState(me.data.businessStatus) === "NONE" &&
      !isBillingPath(pathname) &&
      !isWorkspaceSetupPath(pathname)
    ) {
      router.replace("/subscription");
    }
  }, [
    me.data,
    me.isError,
    me.isLoading,
    pathname,
    router,
    sessionState.status,
    signedIn,
  ]);

  if (sessionState.status !== "signed-in" || me.isLoading || !me.data) {
    if (me.isError) return <GuardError onRetry={() => void me.refetch()} />;
    return <GuardLoading />;
  }

  if (!me.data.businessId && !isWorkspaceSetupPath(pathname)) {
    return <GuardLoading />;
  }

  if (!canAccessPath(me.data, pathname)) return <GuardLoading />;

  const access = me.data.businessId
    ? getPosAccessState(me.data.businessStatus)
    : "FULL";
  if (
    access === "NONE" &&
    !isBillingPath(pathname) &&
    !isWorkspaceSetupPath(pathname)
  ) {
    return <GuardLoading />;
  }

  // The business chooser stays reachable, to switch or sign out.
  if (work.outside && !isWorkspaceSetupPath(pathname)) {
    return (
      <OutsideHoursScreen
        businessName={
          typeof me.data.businessName === "string" ? me.data.businessName : null
        }
        schedule={work.schedule}
        checking={work.checking}
        onCheck={work.check}
      >
        {work.status?.current && activeBusinessId && (
          <EndWorkButton businessId={activeBusinessId} />
        )}
      </OutsideHoursScreen>
    );
  }

  // With the work counter on, the business opens only after "Start work".
  if (
    work.shiftNotStarted &&
    activeBusinessId &&
    !isWorkspaceSetupPath(pathname)
  ) {
    return (
      <StartWorkScreen
        businessId={activeBusinessId}
        businessName={
          typeof me.data.businessName === "string" ? me.data.businessName : null
        }
      />
    );
  }

  if (isPaymentPath(pathname)) {
    return <>{children}</>;
  }

  return (
    <AppShell>
      {access === "READ_ONLY" && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
          className="mx-4 mt-3 shrink-0 md:mx-6"
        />
      )}
      {children}
    </AppShell>
  );
}
