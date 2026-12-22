/*
 * Permissions workspace route content (Web PLAN 16.1).
 *
 * OWNER-only surface to configure role permissions (CASHIER / WAITER),
 * business working hours, and per-staff-member permission overrides. The
 * route guard already gates /staff/* to OWNER and the app shell shows a
 * read-only banner when access is READ_ONLY; editors additionally disable
 * writes when access is READ_ONLY and surface mapped backend errors.
 */

"use client";

import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useMe } from "@/features/auth/hooks/use-me";
import { getPosAccessState } from "@/components/layout/pos-route-guard";
import { useGetPermissionCatalog } from "../hooks/use-get-permission-catalog";
import { useGetRolePermissions } from "../hooks/use-get-role-permissions";
import { useGetWorkingHours } from "../hooks/use-get-working-hours";
import { RolePermissionEditor } from "./role-permissions-editor";
import { WorkingHoursEditor } from "./working-hours-editor";
import { MemberPermissionsSection } from "./member-permissions-section";

function getStringId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function PermissionsPageContent() {
  const t = useTranslations("Permissions");
  const me = useMe();
  const activeBusinessId = getStringId(me.data?.businessId);
  const access = me.data?.businessId
    ? getPosAccessState(me.data.businessStatus)
    : "FULL";
  const readOnly = access !== "FULL";

  const catalog = useGetPermissionCatalog({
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
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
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

  // At this point, all queries are successful so data is defined
  const catalogData = catalog.data!;
  const rolesReady =
    cashier.isSuccess && waiter.isSuccess && workingHours.isSuccess;
  const rolesError = cashier.isError || waiter.isError || workingHours.isError;

  if (rolesError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>

      <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <RolePermissionEditor
          role="CASHIER"
          catalog={catalogData}
          businessId={activeBusinessId}
          readOnly={readOnly}
        />
        <RolePermissionEditor
          role="WAITER"
          catalog={catalogData}
          businessId={activeBusinessId}
          readOnly={readOnly}
        />
        {!rolesReady ? (
          <PosOsLoader label={t("loading")} fullScreen={false} />
        ) : (
          <WorkingHoursEditor
            businessId={activeBusinessId}
            readOnly={readOnly}
          />
        )}
      </section>

      {!rolesReady ? null : (
        <MemberPermissionsSection
          businessId={activeBusinessId}
          catalogItems={catalogData.permissions}
          readOnly={readOnly}
        />
      )}
    </main>
  );
}
