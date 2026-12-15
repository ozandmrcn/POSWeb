/*
 * First-HTML theme regression test (plan 1.7 defect, decision D9).
 *
 * The marketing routes are partial-prerendered, so the static shell every
 * visitor receives cannot know the `theme` cookie on the server: its raw
 * <html> tag always carries the dark default. The defect was that nothing
 * in the first HTML corrected that before paint for a `theme=light`
 * visitor - the old bootstrap script lived in a streamed Suspense hole in
 * the body, after </head>. The contract this spec pins is therefore: the
 * first HTML response carries a blocking inline script in <head> that
 * reads the theme cookie and sets the `dark` class on <html> before the
 * browser paints (System via prefers-color-scheme), with dark as the
 * no-cookie default.
 *
 * `page.request.get` returns the raw response without executing scripts,
 * so the test extracts that head script and runs it against a fake
 * document seeded with the raw <html> classes, then asserts the effective
 * class. Browser-level theme behaviour stays covered by theme.spec.ts.
 */

import { test, expect, type APIRequestContext } from "@playwright/test";

/*
 * Fetches /en with the given cookie header and returns the raw HTML plus
 * the inline <head> script that reads document.cookie and toggles `dark`.
 * Throws via expect when the first HTML carries no such blocking script.
 */
async function fetchFirstHtml(
  request: APIRequestContext,
  cookie: string | null,
): Promise<{ html: string; script: string }> {
  const response = await request.get("/en", {
    headers: cookie ? { Cookie: cookie } : {},
  });
  expect(response.status()).toBe(200);
  const html = await response.text();

  const headEnd = html.indexOf("</head>");
  expect(headEnd, "first HTML must contain a </head>").toBeGreaterThan(-1);
  const head = html.slice(0, headEnd);
  const inlineScripts = [
    ...head.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),
  ].map((match) => match[1]);
  const script = inlineScripts.find(
    (source) => source.includes("document.cookie") && source.includes("dark"),
  );
  expect(
    script,
    "first HTML must carry a blocking theme script in <head>",
  ).toBeTruthy();
  return { html, script: script as string };
}

/*
 * Runs the shipped head script against a fake document whose <html>
 * classes come from the raw opening tag, with document.cookie set to the
 * request cookie and matchMedia stubbed to the given system preference.
 * Returns whether the effective <html> class contains `dark`.
 */
function effectiveDark(
  html: string,
  script: string,
  cookie: string | null,
  systemDark: boolean,
): boolean {
  const htmlTag = html.match(/<html[^>]*>/)?.[0] ?? "";
  const classAttr = htmlTag.match(/class="([^"]*)"/)?.[1] ?? "";
  const classes = new Set(classAttr.split(/\s+/).filter(Boolean));

  const documentElement = {
    classList: {
      add: (name: string) => {
        classes.add(name);
      },
      remove: (name: string) => {
        classes.delete(name);
      },
      toggle: (name: string, force?: boolean) => {
        const next = force === undefined ? !classes.has(name) : force;
        if (next) {
          classes.add(name);
        } else {
          classes.delete(name);
        }
      },
      contains: (name: string) => classes.has(name),
    },
    style: {} as Record<string, string>,
  };
  const fakeDocument = {
    cookie: cookie ?? "",
    documentElement,
  };
  const fakeWindow = {
    matchMedia: () => ({ matches: systemDark }),
  };

  new Function("document", "window", script)(fakeDocument, fakeWindow);
  return classes.has("dark");
}

test("first HTML applies theme=light without the dark class", async ({
  request,
}) => {
  const { html, script } = await fetchFirstHtml(request, "theme=light");
  expect(effectiveDark(html, script, "theme=light", false)).toBe(false);
});

test("first HTML applies theme=dark with the dark class", async ({
  request,
}) => {
  const { html, script } = await fetchFirstHtml(request, "theme=dark");
  expect(effectiveDark(html, script, "theme=dark", false)).toBe(true);
});

test("first HTML defaults to dark with no theme cookie", async ({
  request,
}) => {
  const { html, script } = await fetchFirstHtml(request, null);
  expect(effectiveDark(html, script, null, false)).toBe(true);
});

test("first HTML applies theme=system from prefers-color-scheme", async ({
  request,
}) => {
  const { html, script } = await fetchFirstHtml(request, "theme=system");
  expect(effectiveDark(html, script, "theme=system", true)).toBe(true);
  expect(effectiveDark(html, script, "theme=system", false)).toBe(false);
});
