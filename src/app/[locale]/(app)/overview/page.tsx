/*
 * The overview moved to the top of Analytics; old bookmarks of /overview
 * still arrive there.
 */
import { redirect } from "@/i18n/navigation";

export const instant = false;

export default async function OverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: "/analytics", locale });
}
