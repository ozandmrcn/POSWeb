/*
 * Permissions workspace route content (Web PLAN 16.1).
 *
 * OWNER-only surface organized into clean tabs (Cashier, Waiter, Working
 * hours, Staff overrides) so each editor has comfortable width on desktop
 * and stays clean and thumb-friendly on phones.
 */
"use client";

import { useSearchParams } from "next/navigation";
import { Clock, ShieldCheck, UserCog } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { getPosAccessState } from "@/components/layout/pos-route-guard";
import { useMe } from "@/features/auth/hooks/use-me";
import { cn } from "@/lib/utils";
import { ROLE_ICONS } from "@/features/staff/role-icons";
import { useGetPermissionCatalog } from "../hooks/use-get-permission-catalog";
import { useGetRolePermissions } from "../hooks/use-get-role-permissions";
import { useGetWorkingHours } from "../hooks/use-get-working-hours";
import { MemberPermissionsSection } from "./member-permissions-section";
import { RolePermissionEditor } from "./role-permissions-editor";
import { WorkingHoursEditor } from "./working-hours-editor";

const TABS = ["manager", "cashier", "waiter", "hours", "members"] as const;
type PermissionsTab = (typeof TABS)[number];

function getStringId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function PermissionsPageContent() {
  const t = useTranslations("Permissions");
  const me = useMe();
  // The address is the only memory of the open tab. Next.js keeps a left page
  // alive with its state, so a copied initial value would show the old tab when
  // the roles list links here again.
  const requested = useSearchParams().get("tab");
  const activeTab: PermissionsTab = TABS.includes(requested as PermissionsTab)
    ? (requested as PermissionsTab)
    : "cashier";
  // Next.js follows the History API, so this re-renders without a navigation.
  const setActiveTab = (tab: PermissionsTab) =>
    window.history.replaceState(null, "", `?tab=${tab}`);
  const activeBusinessId = getStringId(me.data?.businessId);
  const access = me.data?.businessId
    ? getPosAccessState(me.data.businessStatus)
    : "FULL";
  const readOnly = access !== "FULL";

  const catalog = useGetPermissionCatalog({
    businessId: activeBusinessId,
    enabled: Boolean(activeBusinessId),
  });
  const manager = useGetRolePermissions({
    role: "MANAGER",
    businessId: activeBusinessId,
    enabled: Boolean(activeBusinessId),
  });
  const cashier = useGetRolePermissions({
    role: "CASHIER",
    businessId: activeBusinessId,
    enabled: Boolean(activeBusinessId),
  });
  const waiter = useGetRolePermissions({
    role: "WAITER",
    businessId: activeBusinessId,
    enabled: Boolean(activeBusinessId),
  });
  const workingHours = useGetWorkingHours({
    businessId: activeBusinessId,
    enabled: Boolean(activeBusinessId),
  });

  if (!me.data || me.isLoading || catalog.isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }
  if (me.isError || catalog.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }
  if (!activeBusinessId) {
    return (
      <Banner
        variant="warning"
        title={t("noBusiness")}
        description={t("noBusinessBody")}
      />
    );
  }

  const catalogData = catalog.data!;
  const rolesReady =
    manager.isSuccess &&
    cashier.isSuccess &&
    waiter.isSuccess &&
    workingHours.isSuccess;
  const rolesError =
    manager.isError ||
    cashier.isError ||
    waiter.isError ||
    workingHours.isError;

  if (rolesError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const tabs: Array<{
    key: PermissionsTab;
    label: string;
    icon: typeof ShieldCheck;
  }> = [
    { key: "manager", label: t("roleManager"), icon: ROLE_ICONS.MANAGER },
    { key: "cashier", label: t("roleCashier"), icon: ROLE_ICONS.CASHIER },
    { key: "waiter", label: t("roleWaiter"), icon: ROLE_ICONS.WAITER },
    { key: "hours", label: t("workingHours.title"), icon: Clock },
    { key: "members", label: t("tabs.members"), icon: UserCog },
  ];

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-5 px-4 py-5 pb-10 sm:gap-6 sm:px-6 sm:py-8">
      <header className="rounded-3xl border bg-card/80 p-5 shadow-sm sm:p-7">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold break-words">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>

      <div
        role="tablist"
        aria-label={t("title")}
        className="grid grid-cols-2 gap-2 rounded-2xl border bg-card/70 p-1.5 sm:flex sm:flex-wrap"
      >
        {tabs.map(({ key, label, icon: Icon }) => {
          const selected = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(key)}
              className={cn(
                "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                selected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {!rolesReady ? (
        <PosOsLoader label={t("loading")} inline />
      ) : activeTab === "manager" ? (
        <RolePermissionEditor
          key="MANAGER"
          role="MANAGER"
          catalog={catalogData}
          businessId={activeBusinessId}
          readOnly={readOnly}
        />
      ) : activeTab === "cashier" ? (
        <RolePermissionEditor
          role="CASHIER"
          catalog={catalogData}
          businessId={activeBusinessId}
          readOnly={readOnly}
        />
      ) : activeTab === "waiter" ? (
        <RolePermissionEditor
          role="WAITER"
          catalog={catalogData}
          businessId={activeBusinessId}
          readOnly={readOnly}
        />
      ) : activeTab === "hours" ? (
        <WorkingHoursEditor businessId={activeBusinessId} readOnly={readOnly} />
      ) : (
        <MemberPermissionsSection
          businessId={activeBusinessId}
          catalogItems={catalogData.permissions}
          readOnly={readOnly}
        />
      )}
    </main>
  );
}
