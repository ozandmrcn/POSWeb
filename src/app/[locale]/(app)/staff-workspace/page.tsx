/*
 * Legacy staff work center route. Replaced by the single permission-filtered
 * `/dashboard` launcher; redirects keep older bookmarks working.
 */
import { redirect } from "@/i18n/navigation";

export default async function StaffWorkspacePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: "/dashboard", locale });
}
