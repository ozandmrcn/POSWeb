/*
 * Admin login page (Web PLAN 9.1). Server component under the admin
 * route group: the admin group layout already marks the whole segment
 * noindex/nofollow, and this page owns the localized heading. The
 * form is client-only; it needs the query provider for the admin
 * login mutation.
 */
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { AdminLoginForm } from "@/features/admin/components/admin-login-form";

export default async function AdminLoginPage() {
  const t = await getTranslations("Auth.login");

  return (
    <QueryProvider>
      <main className="mx-auto min-w-0 max-w-md px-4 py-8 sm:px-6 sm:py-12">
        <section className="mx-auto min-w-0 w-full rounded-3xl border bg-card p-5 text-card-foreground sm:p-8">
          <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
          <p className="mt-2 text-base break-words text-muted-foreground">
            {t("subtitle")}
          </p>
          <div className="mt-6 min-w-0">
            <AdminLoginForm />
          </div>
        </section>
      </main>
    </QueryProvider>
  );
}
