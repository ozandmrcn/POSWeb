/*
 * Placeholder page body for routes whose real screens arrive in later plan
 * phases. Shells (item 1.2) render these stubs so every navigation link is
 * a working route whose layout can be verified at all viewports; feature
 * items replace each stub with the real screen. The caller passes already
 * translated strings, keeping this component free of hard-coded copy.
 */
export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-semibold break-words">{title}</h1>
      <p className="mt-2 max-w-prose text-base break-words">{description}</p>
    </main>
  );
}
