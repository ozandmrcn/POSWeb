/*
 * Admin design workspace entry point (Web PLAN 9.6).
 * The design references live behind the admin session and share the admin
 * group's noindex metadata and shell.
 */
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

export default async function AdminDesignPage() {
  const locale = await getLocale();
  redirect({ href: "/admin/design/tokens", locale });
}
