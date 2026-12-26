/*
 * Marketing footer (item 1.2). A server component: brand note, primary
 * navigation repeated for small screens, and the copyright line. It sits
 * after the flex-1 content column in the marketing layout, so short pages
 * still push it to the bottom of the viewport.
 */
import { getTranslations } from "next-intl/server";
import { UtensilsCrossed } from "lucide-react";
import { Link } from "@/i18n/navigation";

const NAV_ITEMS = [
  { key: "home", href: "/" },
  { key: "features", href: "/features" },
  { key: "pricing", href: "/pricing" },
  { key: "menus", href: "/menus" },
  { key: "contact", href: "/contact" },
] as const;

export async function MarketingFooter() {
  const t = await getTranslations("MarketingShell");
  const siteName = (await getTranslations("Metadata"))("siteName");

  return (
    <footer className="border-t bg-accent/60 text-accent-foreground">
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex min-w-0 items-center gap-2 text-base break-words">
            {/* Brand mark (item 2.6), matching the header tile. */}
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"
            >
              <UtensilsCrossed className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="font-heading text-lg font-semibold">
                {siteName}
              </span>{" "}
              — {t("footer.note")}
            </span>
          </p>
          <nav aria-label={t("nav.label")}>
            <ul className="flex flex-wrap gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="touch-target inline-flex items-center rounded-md px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="text-base break-words">
          © {siteName}. {t("footer.rights")}
        </p>
      </div>
    </footer>
  );
}
