/*
 * Legal draft page body (PLAN items 2.4 and 2.6). Terms, privacy and cookies
 * share this shell so the three placeholders stay visually identical: a
 * brand card with a scale icon chip and a clearly marked draft panel. The
 * caller passes already translated strings; pages replace this stub when
 * the owner supplies real legal text.
 */
import { Scale } from "lucide-react";

export function LegalDraftPage({
  title,
  draft,
}: {
  title: string;
  draft: string;
}) {
  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="max-w-prose rounded-3xl border bg-card p-6 text-card-foreground sm:p-8">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"
        >
          <Scale className="size-6" />
        </span>
        <h1 className="mt-4 text-4xl font-semibold break-words">{title}</h1>
        <p className="mt-4 rounded-xl border-l-4 border-primary bg-accent p-4 text-base text-accent-foreground">
          {draft}
        </p>
      </div>
    </main>
  );
}
