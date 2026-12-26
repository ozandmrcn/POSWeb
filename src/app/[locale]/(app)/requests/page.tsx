/* Separate table-request workspace for waiter and counter staff operations. */
import { RequestsPageContent } from "@/features/requests/components/requests-page-content";

export const instant = false;

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { view } = await searchParams;
  return <RequestsPageContent view={view === "calls" ? "calls" : "requests"} />;
}
