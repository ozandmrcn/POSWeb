/*
 * Placeholder app page (item 1.2 stub). It exists so the app shell
 * navigation is fully usable before the real screen lands in its phase
 * item; that item replaces this file, keeping the route and shell intact.
 */
import { getTranslations } from "next-intl/server";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";

export default async function ProfilePage() {
  const t = await getTranslations("AppShell");
  const placeholder = await getTranslations("Placeholder");

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-semibold break-words">
          {t("nav.profile")}
        </h1>
        <p className="mt-2 max-w-prose text-base break-words">
          {placeholder("description")}
        </p>
      </div>
      <section className="w-full max-w-xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">{t("passwordTitle")}</h2>
        <p className="mt-2 text-base text-muted-foreground">
          {t("passwordBody")}
        </p>
        <div className="mt-6">
          <ChangePasswordForm />
        </div>
      </section>
    </main>
  );
}
