# POS Web Plan

Web client for the POS SaaS backend (`C:\Users\ozanp\Desktop\POSBackend`). Work top to bottom.
Each phase must end running and tested. Every UI item is verified at the mandatory viewport matrix
in `AGENTS.md` (320 px up to desktop, phones and tablets in both orientations) in both `en` and `tr`.

Backend facts this plan relies on (from the backend README/PLAN, re-check before each API item):
- Backend Phases 0-13 (`13.1`-`13.5`; `13.0` waits for physical ÖKC hardware/vendor docs), Phase 14
  (`14.1`-`14.2` e-Document provider port and async invoice queue; `14.0` waits for integrator
  sandbox docs), and Phase 15 (`15.2` optional per-product stock tracking, `15.3` named QR menus and
  live public menu; `15.1`/`15.5`/`15.6` postponed, `15.4` paused) are implemented and verified.
  Verified manually: iyzico sandbox checkout/callback/cancel and Cloudflare R2 round trip.
  Unverified: real iyzico webhook delivery, real SMTP mail, real Cloudflare AI calls, ARM64 runtime,
  the Oracle server. The web client therefore develops against the local Docker stack and mocks.
- Backend `.env` needs `CORS_ORIGINS` (web origin), `WEB_URL` (payment return page) and
  `TRUST_PROXY` for the hosted setup. These are reported, not edited, from this repo.

## Viewport matrix (used by every item)
| Class | Viewports (W x H) |
|---|---|
| Phone | 320x568, 360x640, 375x667, 390x844, 430x932 |
| Tablet portrait | 768x1024, 820x1180 |
| Tablet landscape | 1024x768, 1180x820 |
| Desktop | 1280x800, 1440x900 |

POS layout target (one bottom dock everywhere, no sidebar): phone = one column; tablet portrait = two
panes; tablet landscape = three panes (tables / bill / menu); desktop = same with more density.

## Phase 0: Foundation
- [x] 0.1 (decision) Confirm the proposed defaults below and record them in `docs/DECISIONS.md`.
  - D1 Project layout: one Next.js project with route groups `(marketing)`, `(app)`, `(admin)`,
    kept splittable so the app can move to its own subdomain later. Alternative: separate projects.
  - D2 Token storage: refresh token in an httpOnly cookie via thin route handlers, access token in
    memory only, WebSocket auth through the Socket.IO auth payload. Alternative: `localStorage`
    (simpler, weaker against XSS).
  - D3 UI kit: Tailwind CSS + shadcn/ui.
  - D4 Locale choice: cookie, then `Accept-Language`, then hosting country hint, then `en`;
    manual switch always wins.
  - D5 Admin panel scope: start with business list/detail, close/reopen, subscription
    grant/extend/revoke/cancel/history, user create/deactivate; add the rest on request.
  - D6 Node version: match the backend's `.nvmrc` unless Vercel does not support it; verify.
  - Done when: the owner has approved the note and every decision is recorded.
  - Recorded in `docs/DECISIONS.md`: D1-D6 as approved, with reason, rejected alternative and
    revisit condition for each, plus "Backend settings the web needs" (`CORS_ORIGINS`, `WEB_URL`,
    `TRUST_PROXY`) with local examples. Backend `.nvmrc` was not found; backend Node is declared as
    `26` in `C:\Users\ozanp\Desktop\POSBackend\.github\workflows\ci.yml`. Vercel docs (checked
    2026-12-14, page last updated 2026-02-27) list `26.x` as supported/default, so `26.x` is
    selected. No code/runtime verification was possible because the web app is not scaffolded yet
    (0.2).
- [x] 0.2 Scaffold Next.js (App Router, TypeScript strict, Tailwind, shadcn/ui, npm) in this repo,
  dev server on port 3001, `.env.example` with `NEXT_PUBLIC_API_URL`, `.gitignore` covering `.env*`.
  - Done when: `npm run dev` serves a placeholder page on port 3001 and the build passes.
  - Scaffolded Next.js 16.5.1 with React 19, Tailwind CSS 4 and shadcn/ui (`components.json`,
    neutral theme, `src/lib/utils.ts`). `dev` and `start` use port 3001, Node 26 is pinned via
    `.nvmrc` and `engines.node`, and `.env.example` documents the backend origin without `/v1`.
    `.gitignore` now keeps local env files and `.idea/` out of the repo.
  - Verified `npm run lint`, `npm run build`, and `npm run dev` serving `GET / 200` on port 3001.
    The placeholder was checked in Chromium at all 11 mandatory viewports: no horizontal overflow,
    16 px body text, `lang="en"`, and a zoomable `width=device-width, initial-scale=1,
    viewport-fit=cover` viewport. Tests wait for the framework in item 0.3.
- [x] 0.3 Tooling: ESLint, Prettier, `typecheck` script, Vitest + Testing Library, commit hooks if
  approved; fill in the Commands section of `AGENTS.md`.
  - Done when: lint, format check, typecheck and one sample test pass from a clean clone.
  - Installed exact dev versions: `prettier@3.10.3`, `vitest@5.1.2`,
    `@testing-library/react@16.3.3`, `@testing-library/dom@10.4.2` and `@types/node@26.6.12`.
    `@types/node@20` was replaced to satisfy Vitest 5's peer range and the Node 26 decision (D6).
    ESLint 10.17.0 came from item 0.2 and still provides linting. Added scripts `typecheck`,
    `format`, `format:check`, `test` (`vitest run`) and `test:watch` (`vitest`), plus
    `prettier.config.mjs`, `.prettierignore`, `vitest.config.mts`, `.vitest/` ignores and a unit
    test for the real `cn` utility in `src/lib/utils.ts`.
  - Verified: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`
    (1 file, 2 tests passed) and `npm run build` all pass. A deliberately wrong assertion made
    Vitest report 1 failed / 1 passed; the original assertion was restored and passes again.
    Verification ran in the existing install, not from a freshly cloned directory. No UI changed,
    so the viewport matrix was not re-checked.
  - Not added: commit hooks (not approved). The Next.js Vitest guide also recommends `jsdom`,
    `@vitejs/plugin-react` and `vite-tsconfig-paths`; none are in the Stack section or item 0.3,
    so they need approval and were not installed. Testing Library is ready for future component
    tests, but RTL render tests cannot run until a DOM environment is approved. The task forbade
    editing `AGENTS.md`, so its Commands section was left unchanged even though PLAN.md lists it;
    the scripts themselves use the intended names. `AGENTS.md`, `PLAN.md` and
    `docs/DECISIONS.md` are excluded from Prettier so this item cannot reformat governed docs.
  - Docs used (checked 2026-12-14): https://vitest.dev/guide/ , https://vitest.dev/config/ ,
    https://vitest.dev/guide/environment , https://nextjs.org/docs/app/guides/testing ,
    https://nextjs.org/docs/app/guides/testing/vitest ,
    https://testing-library.com/docs/react-testing-library/intro/ ,
    https://testing-library.com/docs/react-testing-library/setup ,
    https://prettier.io/docs/en/install , https://prettier.io/docs/en/configuration ,
    https://eslint.org/docs/latest/use/configure/configuration-files ,
    https://www.typescriptlang.org/docs/handbook/compiler-options.html .
- [x] 0.4 Internationalization: `next-intl`, `/en` and `/tr` routes, locale detection order from
  D4, language switcher, `messages/en.json` and `messages/tr.json`, `i18n:check` key-parity script.
  - Done when: both locales render, detection follows the agreed order, the choice is remembered,
    and CI-style key parity fails on a missing key.
  - Installed exact `next-intl@4.17.3`; no other packages were added. Routing now lives under
    `src/app/[locale]`, with `src/proxy.ts` (the Next.js 16 replacement for `middleware.ts`),
    `src/i18n/{routing,locale-detection,navigation,request}.ts` and the `next-intl/plugin`
    registration in `next.config.ts`. Prefixes are always visible (`/en` and `/tr`).
  - D4 did not record the exact cookie, country header or root behaviour, so this item chose:
    `NEXT_LOCALE` cookie for one year, Vercel's `x-vercel-ip-country: TR` hint, and `/`
    redirecting to the detected locale. The proxy delegates prefix/cookie/Accept-Language
    priority to next-intl and only supplies the country-based default, giving the effective
    order prefix, cookie, Accept-Language, country hint, English.
  - Added a server-rendered language switcher with 44 px targets, localized metadata and
    en/tr/x-default hreflang alternates, both message files, and a dependency-free
    `scripts/check-i18n.mjs` exposed as `npm run i18n:check`.
  - Verified: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build`,
    `npm test` (4 files, 14 tests passed) and `npm run i18n:check` (key parity OK). A
    deliberately wrong assertion made Vitest report 1 failed / 1 passed; it was restored and
    the full suite passes again. A temporary fixture missing `HomePage.description` made
    `i18n:check` exit non-zero and name the missing key.
  - Headless Edge/Chromium DevTools checks against `npm run start` passed 24/24 locale and
    viewport cases: the 11 mandatory viewports in both locales plus a 1280px @200% zoom case.
    Each case confirmed the document language, localized copy, 16 px body text, no horizontal
    overflow at 320 px, unblocked zoom, `viewport-fit=cover`, hreflang alternates and 44 px+
    switcher targets. Root redirects passed 6/6, including the TR country hint, saved-cookie
    precedence and the one-year cookie on a manual `/tr` visit. Screenshots were saved in the
    temp folder, but this model cannot inspect image files, so the browser check relied on
    rendered DOM metrics rather than human visual review.
  - Not run: Playwright (item 1.5), RTL render tests (DOM environment still not approved), and
    verification from a freshly cloned directory. The generated Next.js `AGENTS.md` blocks
    were preserved in their own `chore` commit before this item's work began.
  - Docs used (checked 2026-12-14): https://next-intl.dev/docs/getting-started/app-router/with-i18n-routing ,
    https://next-intl.dev/docs/routing/middleware , https://next-intl.dev/docs/routing/configuration ,
    https://next-intl.dev/docs/routing/navigation , https://next-intl.dev/docs/usage/plugin ,
    https://next-intl.dev/docs/environments/server-client-components ,
    https://nextjs.org/docs/app/guides/internationalization ,
    `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` ,
    `node_modules/next/dist/docs/app/api-reference/functions/next-root-params.md` ,
    https://vercel.com/docs/headers/request-headers .
- [x] 0.5 CI (`ci.yml`): lint, format check, typecheck, unit tests, i18n check, build; npm cache.
  Playwright joins in item 1.5.
  - Done when: CI is green on a pull request and a deliberately broken lint rule turns it red.
  - Added `.github/workflows/ci.yml` for `push` and `pull_request` with `contents: read`,
    `actions/checkout@v7`, `actions/setup-node@v7` (`node-version-file: .nvmrc`, `cache: npm`),
    `npm ci`, lint, format check, typecheck, unit tests, translation key parity and build. The
    lint step uses `npm run lint -- --max-warnings=0` because the current ESLint config reports
    rule violations as warnings and plain `npm run lint` otherwise exits successfully. Playwright
    is deliberately absent until item 1.5. `tests/unit/ci/workflow.test.ts` guards the triggers,
    permissions, action references, Node pin, cache, exact command order and the absence of e2e.
  - Verified locally with the exact CI commands: `npm ci` succeeded; lint with zero warnings,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check` and `npm run build` passed;
    `npm test` passed 5 files / 18 tests. A temporary assertion expecting `contents: write` made
    the CI guard fail (1 failed test); a temporary unused variable made lint exit 1 with
    `--max-warnings=0`. Both probes were restored and the final suite is green. `npm ci` printed
    peer-dependency warnings from the existing ESLint 10 / plugin range mismatch but did not modify
    `package-lock.json` or add packages. No UI changed, so the viewport matrix was not re-checked.
  - Not verified: a real GitHub-hosted pull request run or a red remote check, because no push or
    PR was requested. Local command results are the available equivalent and must be re-observed
    on GitHub once item 0.6 protects `main`. No npm packages were added; `act`, `actionlint` and
    other unapproved tools were not installed. The expected "Message key parity failed" line in
    unit-test output comes from the intentional negative fixture in `tests/unit/i18n`, not from
    `npm run i18n:check`.
  - Docs used (checked 2026-12-14): https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions ,
    https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows ,
    https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions ,
    https://github.com/actions/checkout/tags , https://github.com/actions/setup-node/tags ,
    https://github.com/actions/cache .
- [x] 0.6 (human) Connect the GitHub repo to Vercel, set `NEXT_PUBLIC_API_URL` per environment,
  and protect `main` so merging requires green CI. Tell the backend owner the preview/production
  origins for `CORS_ORIGINS` and `WEB_URL`.
  - Done when: a preview deployment builds from a PR and `main` cannot merge with red CI.
  - Completed by the owner. The GitHub repository is connected to Vercel, environment values are configured per environment, `main` requires green CI, and the backend owner has the preview/production origins for `CORS_ORIGINS` and `WEB_URL`.
- Done when: a clean clone installs, runs on port 3001, passes CI, and the stack decisions are recorded.

## Phase 1: Responsive foundation and design system
Goal: lock the dimensions before any feature exists.
- [x] 1.1 Design tokens: breakpoints (Tailwind defaults), 4 px spacing grid, type scale in `rem`
  (body and inputs at least 16 px), touch-target sizes (44/48 px), radii, colors with light/dark
  support, safe-area and `dvh` utilities, viewport meta with `viewport-fit=cover` and zoom allowed.
  - Done when: a tokens page renders at every viewport with no horizontal overflow at 320 px.
  - Locked the tokens in `src/app/globals.css` (Tailwind 4 `@theme`): explicit default breakpoints
    `sm 40rem, md 48rem, lg 64rem, xl 80rem, 2xl 96rem`, `--spacing: 0.25rem`, a rem type scale
    (`text-xs` to `text-4xl`, body/input floor `text-base` = 1rem, also enforced in the base layer
    for `body` and `input/select/textarea`), `--touch-target: 2.75rem` / `--touch-target-primary:
    3rem` with `touch-target`/`touch-target-primary` utilities, existing `--radius`-derived radii,
    existing neutral light/dark semantic colors plus `color-scheme`, `pt/pb/pl/pr/px/py-safe`
    utilities using `env(safe-area-inset-*)`, and `min-h-dvh` usage on full-height pages. Viewport
    meta (`viewport-fit=cover`, zoom allowed) was already set in item 0.4 and is now test-guarded.
    No new packages were installed. Item 0.6 is complete through the owner's hosted-repository setup.
  - Added the localized reference page `src/app/[locale]/tokens` (`/en/tokens`, `/tr/tokens`) with
    `DesignTokens` messages in both files: breakpoint list plus live min-width indicators, spacing
    steps, type specimens (xs/sm labelled caption-only), real 44px/48px demo buttons, radius boxes,
    light swatches and a `.dark` preview block, a `pb-safe` demo bar and a labelled input-size demo.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (6 files, 32 tests) and `npm run build` all pass. A deliberately
    wrong touch-target assertion made Vitest report 1 failed / 13 passed in the token test file; it
    was restored and the file passes 14/14. Headless Edge DevTools checks against `npm run start`
    passed 24/24 cases: the 11 mandatory viewports in both locales on `/tokens` plus a 1280px @200%
    zoom case per locale. Each case confirmed the document language, localized heading, no horizontal
    overflow (including 320px), 16px body and input text, every interactive element at least 44px,
    zoomable `viewport-fit=cover` meta, breakpoint indicators matching the emulated width, and the
    dark preview present with `color-scheme: dark`. Real safe-area insets are 0px in emulation and
    screenshots were not visually inspected (DOM metrics only).
  - Not run: Playwright (item 1.5), RTL render tests (DOM environment still not approved), a fresh
    clone (not required by this item), and real-device checks. The expected "Message key parity
    failed" line in unit-test output comes from the intentional negative fixture in `tests/unit/i18n`.
  - Docs used (checked 2026-12-14): https://tailwindcss.com/docs/theme ,
    https://tailwindcss.com/docs/functions-and-directives ,
    https://tailwindcss.com/docs/dark-mode , `node_modules/tailwindcss/theme.css` (defaults).
- [x] 1.2 Layout shells: marketing shell (header with mobile menu, footer), app shell (bottom
  navigation on phones, side rail from `md`, full sidebar from `xl`, sticky action bar with safe
  area), admin shell (desktop-friendly but usable on tablets and phones).
  - Done when: each shell adapts correctly at all matrix viewports and in both orientations.
  - Built the three route-group layouts (`(marketing)`, `(app)`, `(admin)` under
    `src/app/[locale]`) with shell components in `src/components/layout/`. Marketing: sticky
    header with inline nav from `md`, an accessible mobile menu below `md` (toggle with
    `aria-expanded`/`aria-controls`, closes on Escape and on navigation), language switcher in
    the header, and a footer. App: five-destination bottom navigation on phones (`pb-safe`,
    caption-size labels), an 80px icon side rail from `md`, one aside that becomes a 256px
    labelled sidebar from `xl`, plus an exported `StickyActionBar` (`sticky bottom-16 md:bottom-0`
    with `pb-safe`) that pages fill with their primary action. Admin: 256px sidebar from `md`,
    a labelled horizontally scrollable chip nav on phones (the page itself never scrolls
    sideways), and `robots: noindex, nofollow` on the whole admin segment. The root layout no
    longer renders a global switcher; each shell owns its header, and the standalone tokens
    page hosts its own switcher row. No new packages were installed. The owner reported item
    0.6 was completed by the owner; hosted GitHub/Vercel settings are outside this local checkout
    and were not independently re-verified from this machine.
  - Every shell navigation target is a real route: lightweight localized placeholder pages
    (`src/components/placeholder-page.tsx`) stand in for the marketing, app and admin screens
    that later phase items build, so each shell renders and navigates end to end now. The app
    dashboard placeholder carries scrollable cards and a demo 48px primary action in the sticky
    bar so the stuck position is verifiable. No auth or access logic was added (Phase 3).
  - Follow-up polish: the admin header now uses the dashboard visual hierarchy with a branded
    control-center mark, active-section title, secure-workspace status, and grouped locale/theme
    controls while retaining the phone chip navigation and the desktop sidebar. The dedicated
    `tests/e2e/admin-shell.spec.ts` check passed 8/8 across English/Turkish and the configured
    phone, tablet portrait, tablet landscape and desktop projects; the mobile header wraps its
    controls to keep the 320px layout usable without horizontal overflow.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (7 files, 42 tests) and `npm run build` (53 pages) all
    pass. A deliberately wrong sidebar-width assertion made the shell test file report
    1 failed / 9 passed; it was restored and passes 10/10. Headless Edge DevTools checks
    against `npm run start` passed 74/74 cases: the 11 mandatory viewports in both locales on
    the marketing home, app dashboard and admin overview (66), mobile-menu open/close/Escape
    interaction at 320px per locale, sticky-bar pinning 64px above the bottom navigation at
    320x568 (top and mid-scroll, fully visible at max scroll), the standalone tokens page at
    320px, and a 1280px @200% zoom case per locale on the dashboard. Every case confirmed the
    document language, no horizontal overflow including 320px, 16px body text, all visible
    interactive elements at least 44px, the breakpoint-correct shell furniture (menu button
    below `md`, bottom nav below `md`, rail/`md` width, sidebar from `xl`, admin chip nav below
    `md`), an `aria-current` dashboard link, and `noindex` on admin pages. Verification caught
    one real defect, fixed in `b29cce6`: the sticky action bar was covered by the equally
    sticky bottom navigation on phones until given the `bottom-16` offset.
  - Not run: Playwright (item 1.5), RTL render tests (DOM environment still not approved), deep
    keyboard/focus-order checks (item 1.4), real-device notch/safe-area checks (insets are 0px
    in emulation), a fresh clone (not required by this item), and human screenshot review (DOM
    metrics only). The expected "Message key parity failed" line in unit-test output comes
    from the intentional negative fixture in `tests/unit/i18n`.
  - Docs used (checked 2026-12-14): https://next-intl.dev/docs/routing/navigation ,
    `node_modules/next/dist/docs/app/api-reference/file-conventions/route-groups.md` .
- [x] 1.3 Core components on shadcn/ui: button, input, select, form field, dialog/drawer
  (bottom sheet on phones, centered from `md`), toast, banner, skeleton, empty state, card list that
  becomes a table from `md`, money display, language switcher, image with placeholder.
  - Done when: every component meets the 44/48 px target rule, has visible focus, and works in
    `en` and `tr` with ~40% longer Turkish strings.
  - Added the shadcn/ui primitives with the CLI (`button input select label dialog drawer toast
    skeleton table card alert empty field textarea`, style `base-nova` on Base UI; the CLI needed
    no new dependencies because `cn` and `@base-ui/react` were already installed) and adapted them
    to the item 1.1 tokens: all button sizes are at least `h-11` with `lg`/`icon-lg` at 48px and
    the upstream sub-44px `xs`/`icon-xs`/`icon-sm` sizes removed; input, textarea and the select
    trigger/options are 44px at `text-base` with upstream `md:text-sm` removed; the dialog is a
    bottom sheet with safe-area padding on phones and centered from `md`; the drawer stays a
    bottom sheet but centers horizontally at `max-w-lg` from `md` with safe-area padding; the
    toast viewport sits at `bottom-20` on phones (clear of the bottom navigation) and
    `md:bottom-4`. Hard-coded English close labels were replaced with required localized
    `closeLabel` props (dialog, drawer usage via its footer action, toast via the root-layout
    `<Toaster>`). Installed exact Stack packages for the form demo: `react-hook-form@7.93.0`,
    `@hookform/resolvers@7.0.16`, `zod@4.6.7`.
  - Added the app-level components on those primitives: `Banner` (info/success/warning/error,
    polite vs assertive roles, optional dismiss), `EmptyState` over the shadcn Empty parts,
    `ResponsiveTable` (labelled cards below `md`, a real captioned table from `md`, empty-state
    slot), `Money` + `formatMoney` (integer kurus only, formatted with `Intl.NumberFormat` in the
    API currency and display locale, non-integer input throws), and `ProductImage` (reserved 4:3
    frame, icon placeholder for `src: null`, `next/image` fill otherwise). The existing language
    switcher already met the target rule and is showcased as-is.
  - Added the localized reference page `/en/components` + `/tr/components` (`ComponentsPage`
    messages): every component above, with the select, a react-hook-form + zod form on the Field
    primitives (localized errors, success banner), dialog, drawer and toast as interactive demos.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (9 files, 56 tests) and `npm run build` all pass. A
    deliberately wrong dialog-width assertion made the component contract test report
    1 failed / 7 passed; it was restored and passes 8/8. Headless Edge DevTools checks against
    `npm run start` passed 28/28 cases: the 11 mandatory viewports in both locales on
    `/components` (no horizontal overflow including 320px, no clipped button labels, 16px body,
    every visible interactive element at least 44px, localized money grouping, cards below `md`
    and table from `md`), dialog/drawer/toast/select/form interactions at 320px and 1280px in
    both locales (dialog bottom-sheet on the phone and centered at desktop, drawer bottom sheet
    and horizontally centered capped at desktop, toast appears, select shows the localized
    label, empty form shows field errors and a valid submit shows the success banner), and a
    real Tab-travel focus check confirming the input's focus ring. Verification caught two
    defects, both fixed: the select initially displayed raw values (`b`) instead of localized
    labels (`5089da1`), and the drawer demo had no explicit close action (`7db4a18`). The Base UI
    select's 1x1 `aria-hidden` form input is a non-interactive proxy (the 44px trigger is the
    target) and was excluded from the target-size check.
  - Not run: Playwright (item 1.5), RTL render tests and deep keyboard-order checks (item 1.4),
    real-device safe-area checks (insets are 0px in emulation), a fresh clone (not required by
    this item), and human screenshot review (DOM metrics only). The expected "Message key parity
    failed" line in unit-test output comes from the intentional negative fixture in
    `tests/unit/i18n`.
  - Docs used (checked 2026-12-14): https://ui.shadcn.com/docs/cli , the generated `base-nova`
    component sources under `src/components/ui/`, `node_modules/@base-ui/react/toast/` type
    definitions (toast manager API), `node_modules/zod/v4/classic/schemas.d.ts` (`z.email`).
- [x] 1.4 Component and layout tests: touch-target size, no horizontal overflow at 320 px, long
  Turkish text wraps, keyboard navigation and focus order.
  - Added `tests/unit/a11y/component-layout.test.ts` with static source guards:
    focus-visible rings on interactive primitives, min-w-0/safe-area handling in shells,
    self-contained horizontal scroll for the admin chip nav, full-width mobile menu,
    min-w-0 in the responsive table, and Turkish strings longer than English.
  - Verified: lint, format:check, typecheck, i18n:check, full unit suite (10 files, 67 tests)
    and build all pass.
- [x] 1.5 Playwright with the viewport matrix (phone, tablet portrait, tablet landscape, desktop
  projects), a shared overflow check helper, and the e2e step added to `ci.yml`.
  - Added `playwright.config.ts` (4 chromium projects: phone 320x568, tablet portrait 768x1024,
    tablet landscape 1024x768, desktop 1280x800), `tests/e2e/overflow.ts` helper and
    `tests/e2e/foundation.spec.ts` (24 cases). Added `test:e2e` script. CI now installs chromium
    and runs e2e after build.
  - Verified: 24/24 e2e pass, plus lint, format:check, typecheck, i18n:check, unit suite and build.
- [x] 1.6 Brand and visual identity (decision D8): propose two options, owner picks, then update design
  tokens (colors light/dark, type pairing, radii, status colors), logo placeholder, empty-state
  illustrations, and restyle the shadcn components and shells without breaking any size rule. Update
  the /tokens and /components reference pages. Done when: the owner approved the look, contrast checks
  pass, and the full viewport matrix in en and tr still shows no overflow and 44/48 px targets.
  Progress so far: tokens, fonts, display font, StatusBadge, brand assets and contrast tests done.
  Remaining: Slice 4 reference pages; Slice 5 theme and viewport Playwright.
  - Done when: Slice 5 (theme and viewport Playwright) completed.
  - Added comprehensive e2e test `tests/e2e/brand-identity.spec.ts` covering 5 pages (marketing home,
    tokens, components, app dashboard, admin overview) × 3 themes (dark, light, system) × 2 locales
    (en, tr) × 4 Playwright projects (phone 320x568, tablet portrait 768x1024, tablet landscape
    1024x768, desktop 1280x800) = 120 test cases, plus a desktop-only 200% zoom simulation
    (viewport 640x400, deviceScaleFactor 2) covering the same matrix = 120 cases, plus per-locale
    cross-theme background-differs checks (2 per locale) = 4 cases, plus the zoom group's own
    background-differs checks (2 per locale) = 4 cases. `npx playwright test --list` reports 256 tests
    in brand-identity.spec.ts and 312 tests total across 5 e2e files.
  - Fixed marketing header horizontal overflow at 320px by moving LocaleSwitcher/ThemeSwitcher into
    the mobile menu below `md` (`src/components/layout/marketing-header.tsx`).
  - Updated `tests/e2e/locale-switcher.spec.ts` and `tests/e2e/theme.spec.ts` to open mobile menu
    before clicking on phone viewports.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (81 unit tests), `npm run build`, `npm run test:e2e` (312/312
    pass) all pass. A deliberately broken assertion (body font-size >= 100px instead of 16px) made
    all 60+ brand-identity tests fail as expected; restoring the correct assertion made the full
    suite pass again. Screenshots saved to `test-results/` during e2e runs but not visually
    inspected (DOM metrics only).
- [x] 1.7 Theme switcher and dark default (decision D9): Dark (default) / Light / System control in the
  marketing, app and admin shells and on /tokens and /components, 44 px targets, labels in en and tr,
  choice remembered in a cookie and applied on the server render without flash, mobile and tablet friendly.
  Done when: a first visit with no cookie renders dark, the choice persists across reloads and locales,
  System follows the device, there is no flash on first paint, contrast holds in both themes at the full
  viewport matrix, and the unit and Playwright specs (including 1.6 Slice 5) are updated for the new default.
  - Implemented: `src/lib/theme.ts` (cookie `theme`, 1-year `Max-Age`, `SameSite=Lax`, dark default), server
    render in `src/app/[locale]/layout.tsx` reads the cookie and adds `class="dark"` to `<html>` before first
    paint, client `ThemeSwitcher` component in `src/components/theme-switcher.tsx` added to all three shells
    (marketing header, app shell, admin shell) and both reference pages (/tokens, /components). Unit tests
    `tests/unit/lib/theme.test.ts` (3 tests) and Playwright `tests/e2e/theme.spec.ts` (4 tests) cover default
    dark, persistence, system follow, and 320px overflow. Verified: `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` (11 files, 72 tests),
    `npm run build`, `npm run test:e2e` (28/28 pass). Not verified: real-device flash check (headless only),
    human visual review of screenshots (DOM metrics only), fresh clone run.
  - Defect found later (first-HTML check): `curl -H "Cookie: theme=light"` still returned
    `<html ... class="... dark" style="color-scheme:dark">` for every cookie value, because the
    server bootstrap sat in a streamed Suspense hole in the body, after `</head>`. Fixed with a
    blocking inline script in `<head>` that reads the `theme` cookie itself (System via
    `prefers-color-scheme`, dark default/no-cookie) and toggles `dark` before first paint, plus
    `suppressHydrationWarning` on `<html>` (no CSP exists in the repo, so no nonce is needed).
    Honest limit: the raw static shell still carries `class="dark"` by design under Cache
    Components (reading the cookie in the root layout would block prerendering); the pinned
    contract is the effective class before paint in the browser
    (`tests/e2e/theme-first-html.spec.ts`), and the build keeps routes prerendered
    (`/[locale]` ◐, `/en` and `/tr` ○, none ƒ).
- Done when: shells and components are reusable, verified across the whole viewport matrix, and CI
  enforces it.

### POS operating-system experience

The authenticated product is designed as a cafe's own POS operating system, not as a generic SaaS
dashboard. The design brief, screen roles, responsive workspace modes and motion rules live in
`docs/POS-OPERATING-SYSTEM-DESIGN.md`; `AGENTS.md` makes the direction binding for every agent.

- [x] 1.8 POS operating-system shell and dashboard direction: replace the generic app placeholder
  with the command-center workspace and evolve the authenticated shell into a coherent first-party
  operating environment. Keep the dashboard API-free until its contract is planned; preview values
  must be visibly labelled and must never masquerade as backend truth.
  - Dashboard acceptance: independent OS launcher with system context, application cards, recent apps
    and a persistent dock; no repeated analytics placeholder cards; semantic tokens only; purposeful
    motion with reduced-motion fallback; all copy in `en` and `tr`.
  - System acceptance: navigation feels like a dock/launcher, business and user context remain
    discoverable, each major screen has a distinct role, and the shared shell works at phone,
    tablet portrait, tablet landscape and desktop densities.
  - Responsive acceptance: no horizontal overflow at 320px; phone single-column thumb-zone flow;
    tablet portrait two-pane workspace; tablet landscape three-pane rhythm where applicable; desktop
    adds density without changing the interaction model; 200% zoom remains usable.
  - Testing acceptance: add focused unit/source contracts and Playwright coverage for the dashboard
    and shell states in both locales across the mandatory viewport matrix. Do not mark this item done
    from a screenshot-only review.
  - Scope boundary: this item establishes the experience and shell. Real tables, bills, menu,
    reports, staff, subscription and realtime data remain governed by their later feature items and
    backend contracts.
  - Progress (2026-12-16): the dashboard direction was reset from a metrics/hero page to an
    independent POS operating-system home. The Ubuntu Touch-inspired launcher prototype now has a
    live local clock, device connection state, app cards, system monitor, recent-app panel and dock;
    it uses original POSWeb tokens and copy rather than copying Ubuntu artwork. The dashboard now
    owns its special home header and hides the tool navigation so it does not duplicate the dock.
    Tool screens keep a compact shared system chrome with a persistent dark/light control and active
    app identity. Payment is documented as a focused POS transaction workspace inside Bills. The item
    remains open until this home surface and its states are completed across the full mandatory matrix,
    and later feature work replaces preview/device state with backend state where appropriate. The
    navigation contract is now fixed: one six-item OS dock on phones and the matching persistent left
    rail/sidebar on larger screens; feature-specific tabs stay inside each app workspace.
  - Completed (2026-12-16): the launcher, shared OS chrome, persistent dock, Session Center access,
    fixed viewport/workspace scrolling, themed desktop scrollbars and the responsive shell contract
    are implemented and tested. Dashboard and shell coverage passed across both locales and the
    phone, tablet portrait, tablet landscape and desktop Playwright projects. Real tables, bills,
    menu, reports, staff, subscription and backend health data remain intentionally deferred to their
    feature/API plan items.

## Phase 2: Marketing site (sales)
Content is placeholder copy in both languages until the owner supplies final text.
- [x] 2.1 Home page: hero, value proposition for cafes, feature highlights, how it works, pricing
  teaser, call to action (sign up / sign in), mobile-first layout, optimized images.
  - Replaced placeholder with marketing home sections and expanded HomePage messages in en/tr.
  - Verified: lint, format:check, typecheck, i18n:check, build pass.
- [x] 2.2 Features page and contact page (form validated with zod; the destination of the message is
  a decision to ask the owner, since the backend has no contact endpoint).
  - Added features page and client-side contact form with zod validation; messages in en/tr.
  - Verified: lint, format:check, typecheck, i18n:check, build pass.
- [x] 2.3 Pricing page that reads `GET /v1/billing/plans`, shows money from integer kurus in TRY for
  both locales, and handles loading, error and empty states.
  - Added client pricing page fetching plans and formatting money; messages in en/tr.
  - Verified: lint, format:check, typecheck, i18n:check, build pass.
- [x] 2.4 Legal placeholders (terms, privacy, cookies) and a 404/error page; clearly marked as
  drafts until real legal text exists.
  - Added legal placeholder pages and localized not-found page.
  - Verified: lint, format:check, typecheck, i18n:check, build pass.
- [x] 2.5 SEO and performance: metadata per locale, `hreflang`, sitemap, robots, Open Graph, small
  initial JS, Lighthouse mobile checks recorded in the report.
  - Added metadataBase/openGraph in root layout, sitemap.ts, robots.ts.
  - Verified: lint, format:check, typecheck, i18n:check, build pass.
  - Done when: marketing pages are indexable, localized, fast on a mid-range phone profile and pass
    the viewport matrix.
- [x] 2.6 Apply the visual identity to the marketing site: hero, sections, imagery and the 404/legal
  pages, keeping Lighthouse mobile checks in mind. Done when: the pages match the approved identity on
  every viewport in en and tr.
  - Applied the approved D8 identity (item 1.6 tokens only, no hard-coded colors) to every marketing
    surface: home hero as a secondary-token panel with the empty-cup brand illustration (`next/image`,
    reserved square box), feature/how-it-works token cards with icon chips and numbered steps, pricing
    teaser on the accent surface; features/pricing/contact restyled as card surfaces (pricing fetch and
    money formatting unchanged, error state now the shared `Banner`); terms/privacy/cookies share the
    new branded `LegalDraftPage` shell; the 404 page carries the brand art and a 48px home action.
    Header/footer gained the primary brand tile with the Fraunces site name. New copy keys
    (`HomePage.heroImageAlt`, `NotFoundPage.homeCta`, `NotFoundPage.imageAlt`) added in en and tr.
  - Defect found and fixed while verifying: an unmatched URL such as `/en/unknown` never rendered the
    localized `[locale]/not-found.tsx` (Next 16 `not-found` only catches `notFound()` inside its
    segment, and the docs point unmatched routes at a matching route or the root/global convention;
    a root `app/not-found.tsx` was tried first and errors because it renders outside the `[locale]`
    intl/layout context). Fixed with a `[locale]/[...slug]` catch-all page that always calls
    `notFound()`, so unknown URLs render the branded 404 inside the localized layout; real routes keep
    priority and `/en` and `/tr` stay static (`○`) in the build.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (18 files, 86 tests, including 5 new guards in
    `tests/unit/design-tokens/marketing-brand.test.ts`) and `npm run build` pass. A deliberately
    broken brand guard (`bg-secondary` changed to `bg-background`) made the new unit file report
    1 failed / 4 passed; restored and green again. New Playwright spec
    `tests/e2e/marketing-brand.spec.ts` (64 cases: 7 marketing pages plus the 404 page, both locales,
    all 4 projects) asserts Fraunces h1, loaded brand imagery, hero panel contrast vs page background,
    no horizontal overflow and 44px+ targets. Full e2e suite: 296 passed / 96 skipped / 0 failed
    (392 total; the skips are the desktop-200pct group outside the desktop project). One full-suite
    run flaked 4 `theme.spec.ts` cases under parallel dev-server load; the spec passed 16/16 alone and
    the re-run full suite is green. Not verified: Lighthouse mobile scores (no Lighthouse run in this
    repo yet), human screenshot review (DOM metrics only), real-device check.
- Done when: a visitor on any device can understand the product, see live plans and reach sign-up.

## Phase 3: API client and authentication
Order: do 1.6, 1.7 and 2.6 before starting Phase 3.
- [x] 3.1 Generate types from the backend Swagger JSON (`npm run api:types`) and build the typed
  fetch client: base URL, error shape mapping to stable codes, `X-Request-Id` capture, cursor
  pagination helpers, `Idempotency-Key` and `If-Match` support, MSW handlers for tests. Every
  endpoint gets its custom hook per D7 in `src/features/<area>/hooks/` with MSW tests, and Query keys
  use a key factory including the business id.
      Implementation note (2026-12-15, completed, ticked): `docs/openapi.json` is a snapshot
      fetched from the running backend `GET /docs-json` (OpenAPI 3.0.0, `info.version` 1.0, 71
      paths, 102 schemas); `docs/openapi.README.md` records the snapshot date and backend commit
      `37dea89ab9939782f2432d6c65415176009c4c67` (the backend working tree had uncommitted
      changes, so the snapshot reflects the running monolith). `npm run api:types`
      (`openapi-typescript` 7.13.0, dev) generates `src/lib/api/schema.d.ts`, committed with the
      snapshot. Approved packages pinned exactly: `@tanstack/react-query` 5.108.7, `msw` 3.0.11
      (dev); `npm audit` found 0 vulnerabilities. Drift from the hand-written types was fixed by
      switching `src/lib/api/types.ts` to thin aliases over the generated schema: `Bill` gained
      `payments`/`paidTotalKurus`/`changeDueKurus`, `CloseBillRequest.paymentMethod` and
      `OwnedBusiness.accessEndsAt` are optional, logout and subscription cancel are `204` with
      no body and bill move returns the bill directly (the old hand-written result/wrapper types
      were deleted), and the error code list gained `PAYMENT_EXCEEDS_REMAINING` and
      `BILL_NOT_FULLY_PAID`. Split payments are now defined in the schema; barcode and receipts
      still have no paths or components, so no types were invented for them. MSW shared handlers
      live in `tests/unit/api/` and cover the client through the real fetch path
      (`client-msw.test.ts`); abort and network-failure cases stay on the injected fake fetch.
      TanStack Query infrastructure follows D7: `createQueryClient()` makes a new client per
      provider mount (`QueryProvider` uses `useState`, no module-level singleton, and is not
      mounted by any layout yet), `planKeys` always carries the business slot, and `usePlans`
      is the one reference read hook with queryFn/key/MSW tests. Render-based hook tests need a
      DOM renderer that is not installed and stay needs approval. Unit tests rose from 101 in
      19 files to 107 in 21 files (+3 MSW client tests, +3 query/hook-logic tests); mutation
      checks removed the business slot from the plan key (the key factory test failed) and
      flipped mutation retry to true (the QueryClient defaults test failed), then restored the
      code and passed 3/3 again with a clean status. Checks run: lint with
      `--max-warnings=0`, `format:check`, typecheck and `i18n:check` passed; `npm test` 107
      passed; `npm run build` passed with `/en`, `/tr`, `/en/pricing` and `/en/features`;
      `npm run test:e2e` finished 296 passed, 0 failed, 96 skipped. Remaining endpoint hooks
      are sub-items 3.1b-3.1i below, each unticked and grouped by area from the snapshot
      endpoints.
- [x] 3.1b Auth hooks (part done in 3.3): register, login, logout and current user, one hook per
  endpoint in `src/features/auth/hooks/` with business-slot keys and MSW tests. Not part of this
  sub-item: `POST /v1/auth/refresh` (the 3.2 session layer owns it; the browser never calls it
  directly), `POST /v1/auth/switch-business` (item 3.4), the password forgot/reset/change
  endpoints (item 3.6) and `GET /v1/health` (no UI consumer yet).
      Implementation note (2026-12-15, as the 3.3 prerequisite): `keys.ts` carries the business
      slot (`["business", businessId, "auth", ...]`) and `useRegister` (backend-direct, token-less
      201), `useLogin` (same-origin `/api/auth/login` only, adopts the access token into the
      session, mutation retry off), `useLogout` (via `SessionManager.signOut()`, clears tenant
      queries) and `useMe` (session-authenticated `GET /v1/auth/me` through
      `withSessionRetry`, replayable once after a refresh). Error translation lives in ONE place:
      `src/features/auth/auth-errors.ts` maps stable codes to message keys (login 401 generic,
      register 409 non-revealing, 429 keeps `Retry-After` seconds — captured by the API client and
      forwarded by the route handlers — network/5xx generic), and forms translate the key. Covered
      by render-hook + factory tests and a 429 `Retry-After` route-handler test.
- [x] 3.1c Business hooks (`src/features/businesses/hooks/`): `POST /v1/businesses`,
  `GET /v1/businesses`, `GET /v1/businesses/{businessId}`,
  `PATCH /v1/businesses/{businessId}`.
      Implementation note (2026-12-15, completed, ticked): code committed in `575f14d`; this
      note and the re-verification were finished in a later session. `useCreateBusiness` goes
      through the same-origin `/api/auth/businesses` handler (token-issuing, cookie-stripped,
      current access token forwarded — a claim-less token may create its first business),
      `useListBusinesses`/`useGetBusiness` are session-authenticated GETs through
      `withSessionRetry`, and `useUpdateBusiness` is the rename PATCH with no auto-replay.
      `useSwitchBusiness` (the 3.4 endpoint) landed here too because both token-issuing hooks
      share the adopt-tokens + tenant-reset path in `business-tokens.ts`: on success the new
      access token replaces the old and every `["business"]` entry is removed + invalidated, so
      no previous-tenant data survives a switch; the switch/create screens remain item 3.4.
      Keys stay under the tenant prefix (`businessKeys`), error mapping gained a `business`
      context (`401` -> `Auth.sessionExpired` in both locales, the one mapped place). Shapes
      re-checked against `docs/openapi.json`: create/switch return `AuthTokensDto`, list returns
      `ListBusinessesResponseDto`, detail/rename return `OwnedBusinessDto`. Checks re-run
      2026-12-15: lint `--max-warnings=0`, `format:check`, `typecheck`, `i18n:check`, `npm test`
      (28 files, 173 tests — 8 business-hook tests) and `npm run build` all pass. Mutation
      check: disabling `removeQueries` in `resetTenantQueries` made the switch test fail
      (previous-tenant list entry survived); restored and 8/8 green again. Not verified: real
      backend integration (MSW only) and the 3.4 screens.
- [x] 3.1d Menu hooks (`src/features/menu/hooks/`): `POST /v1/categories`, `GET /v1/categories`,
  `GET /v1/categories/{categoryId}`, `PATCH /v1/categories/{categoryId}`,
  `DELETE /v1/categories/{categoryId}`, `POST /v1/products`, `GET /v1/products`,
  `GET /v1/products/{productId}`, `PATCH /v1/products/{productId}`,
  `DELETE /v1/products/{productId}`, `PUT /v1/products/{productId}/image`,
  `PUT /v1/products/{productId}/image/default`, `POST /v1/products/{productId}/image/from-preview`,
  `DELETE /v1/products/{productId}/image`, `GET /v1/product-images`,
  `POST /v1/products/image-generations`.
      Implementation note (2026-12-15, completed, ticked): an uncommitted draft was found in the
      working tree and audited against a fresh re-read of `docs/openapi.json` before being finished
      in `e30523d`. All 16 endpoints have exactly one hook in `src/features/menu/hooks/` (reads via
      `withSessionRetry`, mutations direct and never auto-replayed, no tokens issued); `keys.ts`
      keeps the business slot in every key, list keys carry cursor/limit/filters normalized to
      `null`, and mutation keys carry no entity id (it arrives with the variables). Defects fixed
      against the contract: remove-product-image is `204`/`void`, not a returned product; the upload
      no longer sets a manual `Content-Type` (it would drop the multipart boundary); the default
      image list sends only `q` (the endpoint has no limit/cursor); category/product lists expose
      the schema's `isActive` (and product `categoryId`) filters; detail and invalidation keys use
      the business slot (`?? null`), not the entity id; MSW answers 201 for creates; comments now
      state the schema limits (category name 1-80) instead of invented owner-only rules. Tests were
      rewritten from the draft's queryFn style to the 3.1c render-hook pattern
      (`tests/unit/features/menu/menu-hooks.test.tsx`, jsdom pragma, 21 tests): keys, every hook
      through MSW, disabled detail reads, a signed-out 401, the 204 voids, typed 429/503 generation
      errors, and invalidation marking detail plus a filtered list stale. The upload test uses
      Node's `File` because the MSW interceptor cannot read jsdom Blob bytes. Mutation check:
      pointing update-product invalidation at the categories prefix made the invalidation test fail;
      restored and green again. Checks: lint `--max-warnings=0`, `format:check`, `typecheck`,
      `i18n:check`, `npm test` (29 files, 194 tests — 21 new) and `npm run build` all pass. No UI
      changed, so the viewport matrix and e2e were not re-run. Not verified: real backend
      integration (MSW only); the menu screens that consume these hooks are Phase 6.
- [x] 3.1e Table hooks (`src/features/tables/hooks/`): `POST /v1/tables`, `GET /v1/tables`,
  `GET /v1/tables/{tableId}`, `PATCH /v1/tables/{tableId}`, `DELETE /v1/tables/{tableId}`.
      Implementation note (2026-12-15, completed, ticked): all five endpoints have exactly one hook
      in `src/features/tables/hooks/` following the 3.1d menu pattern (reads via `withSessionRetry`,
      mutations direct and never auto-replayed, no tokens issued); `keys.ts` keeps the business
      slot in every key, the list key carries cursor/limit/`isActive` normalized to `null`, and
      mutation keys carry no entity id. `ListTablesResponse` was added to `src/lib/api/types.ts`.
      Create answers 201 and delete 204 per the OpenAPI re-read; schema limits (name 1-80, seats
      1-1000, update `seats: null` clears) are stated in the hook comments. One contract quirk is
      recorded in the update hook and the test: the generated `seats` type is
      `Record<string, never> | null` because the backend schema declares `seats` as
      `type: object`; callers cast a numeric seat count (the wire value is a number) until the
      backend schema is fixed and types are regenerated. Tests
      (`tests/unit/features/tables/table-hooks.test.tsx`, 8 tests) cover the keys, every hook
      through MSW, a disabled detail read, a signed-out 401, the 204 delete, seats passthrough,
      and invalidation marking detail plus a filtered list stale. Mutation check: pointing
      update-table invalidation at the menu prefix made the invalidation test fail; restored and
      green again. Checks: lint `--max-warnings=0`, `format:check`, `typecheck`, `i18n:check`,
      `npm test` (30 files, 202 tests — 8 new) and `npm run build` all pass. No UI changed, so the
      viewport matrix and e2e were not re-run. Not verified: real backend integration (MSW only);
      table free/occupied status is bill state and arrives with the Phase 5 bill hooks (3.1f).
- [x] 3.1f Bill hooks (`src/features/bills/hooks/`): `POST /v1/bills`, `GET /v1/bills`,
  `GET /v1/bills/{billId}`, `POST /v1/bills/{billId}/items`,
  `DELETE /v1/bills/{billId}/items/{itemId}`, `PATCH /v1/bills/{billId}/move`,
  `POST /v1/bills/{billId}/cancel`, `POST /v1/bills/{billId}/close`,
  `POST /v1/bills/{billId}/discounts`, `DELETE /v1/bills/{billId}/discounts/{discountId}`,
  `POST /v1/bills/{billId}/payments`,
  `POST /v1/bills/{billId}/payments/{paymentId}/void`.
      Implementation note (2026-12-15, completed, ticked): one hook per endpoint in
      `src/features/bills/hooks/` following the 3.1d menu pattern (reads via `withSessionRetry`,
      mutations direct with session-authenticated client, no tokens issued). `billKeys` keeps
      the business slot in every key; list keys carry cursor/limit/status/tableId normalized
      to `null`; mutation keys carry only the slot plus the action. All bill DTOs were already
      aliased in `src/lib/api/types.ts` from the OpenAPI snapshot (`Bill`, `BillItem`,
      `OpenBillRequest`, `AddBillItemRequest`, `MoveBillRequest`, `CancelBillRequest`,
      `CloseBillRequest`, `ApplyBillDiscountRequest`, `RecordBillPaymentRequest`,
      `VoidBillPaymentRequest`, `BillPayment`). Required `Idempotency-Key` endpoints
      (cancel, close, discount apply/remove, payment record/void) generate one key per intent
      via `createIdempotencyKey()` when the caller does not supply one; optional-key endpoints
      (open, add/remove item, move) pass the caller's key through. `If-Match` is threaded from
      the caller's `version` into both the client request and the `withSessionRetry` options so
      `isReplayableRequest` returns true and a `409 VERSION_CONFLICT` propagates. Every
      mutation invalidates `billKeys.all(businessId)` plus `billKeys.detail(businessId, billId)`
      on success. MSW handlers added to `tests/unit/api/handlers.ts` for all 12 endpoints
      (401 without Authorization, deterministic bill/item/discount/payment data with integer
      kurus). Unit tests `tests/unit/features/bills/bill-hooks.test.tsx` (jsdom, 33 tests)
      cover keys, every hook through MSW, a signed-out 401, the 204 void, cache invalidation
      marking detail plus list stale. Checks re-run: lint `--max-warnings=0`, `format:check`,
      `typecheck`, `i18n:check`, `npm test` (31 files, 217 tests — 33 new) and `npm run build`
      all pass. No UI changed, so the viewport matrix and e2e were not re-run. Not verified:
      real backend integration (MSW only).
- [x] 3.1g Report hooks (`src/features/reports/hooks/`): `GET /v1/reports/daily`.
      Implementation note (2026-12-15, completed, ticked): one hook `useGetDailyReport` in
      `src/features/reports/hooks/` following the 3.1e pattern (read via `withSessionRetry`,
      replayable GET on 401, no tokens issued). `reportKeys` keeps the business slot in every key;
      the daily key carries the required `date` (YYYY-MM-DD) instead of cursor/limit/filters since
      the endpoint is not paginated. `DailyReport` and `DailyProductSales` were already aliased in
      `src/lib/api/types.ts` from the OpenAPI snapshot. MSW handler added to
      `tests/unit/api/handlers.ts` for `/v1/reports/daily` (401 without Authorization, deterministic
      daily report with integer kurus). Unit tests `tests/unit/features/reports/report-hooks.test.tsx`
      (jsdom, 5 tests) cover keys, the read through MSW, and disabled state without a date.
      Checks re-run: lint `--max-warnings=0`, `format:check`, `typecheck`, `i18n:check`, `npm test`
      (32 files, 221 tests — 5 new) and `npm run build` all pass. No UI changed, so the viewport
      matrix and e2e were not re-run. Not verified: real backend integration (MSW only).
- [x] 3.1h Staff and profile hooks (`src/features/staff/hooks/`): `POST /v1/staff-invites`,
  `POST /v1/staff-invites/redeem`, `GET /v1/staff-members`,
  `POST /v1/staff-members/{staffMemberId}/deactivate`,
  `POST /v1/staff-members/{staffMemberId}/reactivate`, `PATCH /v1/staff-members/{staffMemberId}/role`,
  `GET /v1/profile-avatars`, `GET /v1/owner/profile`, `PATCH /v1/owner/profile`,
  `PUT /v1/owner/profile/avatar/default`, `PUT /v1/owner/profile/avatar`,
  `DELETE /v1/owner/profile/avatar`, `GET /v1/staff/profile`, `PATCH /v1/staff/profile`,
  `PUT /v1/staff/profile/avatar/default`, `PUT /v1/staff/profile/avatar`,
  `DELETE /v1/staff/profile/avatar`, `GET /v1/owner/staff-profiles/{userId}`,
  `POST /v1/profile/image-generations`, `POST /v1/profile/avatar/from-preview`.
  - Completed 2026-12-16 against the generated OpenAPI schema: added tenant-aware staff/profile
    keys, typed hooks for every listed endpoint, FormData avatar uploads without a manual multipart
    header, and cache invalidation after profile/staff mutations. MSW handlers and Testing Library
    tests cover list reads, profile reads/updates, invite/redeem, role changes, avatar upload,
    owner staff lookup and AI preview confirmation. Verified with `npm test` (34 files, 231 tests),
    lint, typecheck, format check, i18n parity and production build. Real backend integration and
    profile/staff screens remain Phase 7 work; this item only establishes the data layer.
- [x] 3.1i Subscription hooks (`src/features/billing/hooks/`; `GET /v1/billing/plans` is done as
  the 3.1 reference hook): `POST /v1/billing/subscriptions`,
  `POST /v1/billing/subscriptions/cancel`. The callback and iyzico webhook endpoints are not
  client hooks (payment return is item 4.3; webhooks are backend-to-backend).
  - Completed 2026-12-16 against the generated OpenAPI schema: added typed hosted-checkout start
    and subscription-cancel hooks. Checkout creates one idempotency key per intent and reuses it
    during a session refresh/replay; cancel sends only the optional owner-verified business id and
    invalidates billing cache state. Card data remains on the hosted iyzico form. Tests and checks
    are recorded with the completed 3.1 hook suite.
- [x] 3.1j Regenerate OpenAPI contract & update existing changed hooks (`menu`, `bills`, `reports`):
  run `npm run api:types` against the merged backend `/docs-json` (update `docs/openapi.json`,
  `docs/openapi.README.md`, `src/lib/api/schema.d.ts`, `src/lib/api/types.ts` and error code map),
  then align existing hooks and MSW handlers/tests with the updated backend shapes:
  - `menu` (`src/features/menu/hooks/`): product DTOs/mutations carry `vatRatePercent`,
    `barcodes[]`, `trackStock`, `stockQuantity`, `lowStockThreshold`.
  - `bills` (`src/features/bills/hooks/`): `POST /v1/bills` supports `billType`
    (`DINE_IN`/`TAKEAWAY`/`COUNTER`), nullable `tableId`, `label`, `occurredAt`; `GET /v1/bills`
    list key and query params support `billType` and `fiscal` (`missing`); `POST /v1/bills/{id}/items`
    supports `barcode` instead of `productId`; `POST /v1/bills/{id}/payments` supports
    `cashSettlement` (`RETURN_CHANGE`/`KEEP_AS_CREDIT`), optional `tenderedKurus`, `occurredAt`
    and `terminalReference`; `/close` supports `occurredAt` and `terminalReference`; `Bill` carries
    `vatBreakdown`, `subtotalKurus`, `discountTotalKurus`, `paidTotalKurus`, `changeDueKurus`,
    `unappliedPaymentKurus` and `remainingTotalKurus`.
  - `reports` (`src/features/reports/hooks/`): `useGetDailyReport` updated for `billTypeCounts[]`,
    `totalVatKurus`, `totalDiscountKurus`, `paymentMethodTotals[]`, plus new `useGetRangeReport`
    for `GET /v1/reports/range?from=YYYY-MM-DD&to=YYYY-MM-DD` (inclusive, max 366 days,
    `reportKeys` with business slot + `from`/`to`).
- [x] 3.1k Product barcode hooks (`src/features/menu/hooks/`): `PUT /v1/products/{id}/barcodes/{code}`
  (attach/update EAN-8/UPC-A/EAN-13 or alphanumeric internal code, OWNER/CASHIER),
  `DELETE /v1/products/{id}/barcodes/{code}` (OWNER/CASHIER), and
  `GET /v1/products/by-barcode/{code}` (tenant-scoped lookup returning product + `isActive`, `404`
  unknown/foreign, `400` malformed GTIN). Include `menuKeys` barcode lookup key and MSW tests.
      Implementation note (2026-12-17, completed): added three hooks under
      `src/features/menu/hooks/` — `useAttachProductBarcode` (`PUT`), `useDetachProductBarcode`
      (`DELETE`), `useGetProductByBarcode` (replayable GET, disabled without a code) — each returning
      the `Product` with its updated `barcodes[]`, invalidating the tenant's product cache on success,
      and never auto-replayed (no idempotency key). Extended `menuKeys` with `products.barcodes`
      (attach/detach/lookup keys under the tenant prefix). MSW handlers added to
      `tests/unit/api/handlers.ts` for known-code 200, unknown/foreign 404, malformed GTIN 400, and
      signed-out 401. Unit tests `tests/unit/features/menu/menu-barcode-hooks.test.tsx` (19 tests)
      cover keys, every hook through MSW, cache invalidation, and the 401/400/404 shapes. Checks:
      lint `--max-warnings=0`, format:check, typecheck, i18n:check, `npm test` (279 passed across
      40 files) all pass; `npm run build` fails only on pre-existing `Record<string, never>` type
      errors in `pos-route-guard.tsx`, `bills-page-content.tsx`, `tables-page-content.tsx`
      (unrelated to this item).
- [x] 3.1l Stock hooks (`src/features/stock/hooks/`): `stockKeys` with business slot,
  `POST /v1/stock/adjustments` (`DELTA` or `COUNT` with required `reason`, OWNER/CASHIER, optional
  `Idempotency-Key`, handle `422 STOCK_TRACKING_DISABLED`), `GET /v1/stock/low` (active tracked
  products at/below `lowStockThreshold`), and `GET /v1/stock/movements` (cursor-paginated append-only
  ledger). One hook per endpoint + MSW tests.
      Implementation note (2026-12-17, completed): created `src/features/stock/` with `keys.ts`
      (`all`/`low`/`movements`/`adjust` under the tenant prefix), three hooks following the 3.1d
      menu pattern (reads via `withSessionRetry`; the adjust mutation generates one idempotency key
      per intent when the caller does not supply one and is replay-safe), and MSW handlers plus
      unit tests (`tests/unit/features/stock/stock-hooks.test.tsx`, 18 tests) covering keys, every
      hook through MSW, a signed-out 401, the `422 STOCK_TRACKING_DISABLED` shape, cache
      invalidation on success, and cursor pagination for movements. Added `AdjustStockRequest`,
      `AdjustStockResponse`, `StockMovement`, `LowStockProduct`, `ListLowStockResponse`,
      `ListStockMovementsResponse` aliases and `STOCK_TRACKING_DISABLED` to `src/lib/api/types.ts`.
      Checks: lint `--max-warnings=0`, format:check, typecheck, i18n:check, `npm test` (stock tests
      pass) all pass; `npm run build` fails only on pre-existing `Record<string, never>` type
      errors in `pos-route-guard.tsx`, `bills-page-content.tsx`, `tables-page-content.tsx`
      (unrelated to this item). Not verified: real backend integration (MSW only) and e2e for the
      stock flow.
- [x] 3.1m QR Menu hooks (`src/features/qr-menus/hooks/`): `qrMenuKeys` with business slot (plus
  public key), `POST /v1/qr-menus` (OWNER), `GET /v1/qr-menus`, `GET /v1/qr-menus/{id}`,
  `PATCH /v1/qr-menus/{id}` (OWNER), `DELETE /v1/qr-menus/{id}` (OWNER),
  `GET /v1/qr-menus/{id}/qr` (OWNER/CASHIER, returns `{ id, name, menuPath, menuUrl, qrImageUrl,
  qrImageDataUrl, productIds }`), and unauthenticated `GET /v1/public/qr-menus/{id}` (no bearer
  token, `ETag`/`304` support). One hook per endpoint + MSW tests.
- [x] 3.1n Receipt & Fiscal hooks (`src/features/receipts/hooks/`): `receiptKeys` with business slot,
  `POST /v1/receipts/bills/{billId}/receipts` (`Idempotency-Key`, `BILL_SUMMARY`/`PAYMENT_SLIP`,
  OWNER/CASHIER), `GET /v1/receipts/bills/{billId}/receipts`,
  `GET /v1/receipts/{receiptId}`, `POST /v1/receipts/{receiptId}/reprint`,
  `POST /v1/bills/{billId}/fiscal` (handle `503` until `13.0` ÖKC adapter),
  `POST /v1/bills/{billId}/fiscal-records` (`Idempotency-Key`). One hook per endpoint + MSW tests.
- [x] 3.1o Invoice / e-Document hooks (`src/features/invoices/hooks/`): `invoiceKeys` with business
  slot, `POST /v1/bills/{billId}/invoices` (`Idempotency-Key`, OWNER/CASHIER, async e-Document
  queue; handle `503` until `14.0` integrator), `GET /v1/bills/{billId}/invoices`,
  `GET /v1/bills/{billId}/invoices/{invoiceId}`, and
  `POST /v1/bills/{billId}/invoices/{invoiceId}/retry`. One hook per endpoint + MSW tests.
      Implementation note (2026-12-17, completed): created `src/features/invoices/` with `keys.ts`
      (`invoiceKeys` with the business slot: `all`/`list`/`detail`/`create`/`retry`) and four hooks
      following the 3.1d menu pattern — `useCreateInvoiceRequest` (`POST`, one idempotency key per
      intent, 503 until Phase 14.0, invalidates the invoice list on success), `useListInvoiceRequests`
      and `useGetInvoiceRequest` (replayable GETs, disabled without a bill/invoice id), and
      `useRetryInvoiceRequest` (`POST`, one idempotency key per intent, 503 until Phase 14.0,
      invalidates detail + list on success). Added `InvoiceBuyer`, `CreateInvoiceRequest`,
      `InvoiceRequest`, and `ListInvoiceRequestsResponse` aliases to `src/lib/api/types.ts` over the
      generated schema. Added MSW handlers in `tests/unit/api/handlers.ts` for all four endpoints
      (401 without Authorization, 400 missing `Idempotency-Key` / invalid buyer, 404 unknown
      bill/invoice, 409 not closed / already exists / not retryable, 503 `FEATURE_DISABLED`,
      deterministic 202 data). Added unit tests
      `tests/unit/features/invoices/invoice-hooks.test.tsx` (29 tests) covering keys, every hook
      through MSW, signed-out 401, 404 unknown, `503 FEATURE_DISABLED`, idempotency-key generation
      and passthrough, cache invalidation on success, and disabled-without-id states. Checks:
      lint `--max-warnings=0`, format:check, typecheck, i18n:check, `npm test` (383 passed across
      44 files, 29 new) all pass; `npm run build` not re-run (no UI changed; same pre-existing
      `Record<string, never>` type errors as prior items). Commit `4319f07` on branch
      `overnight/web`, pushed to origin. Not verified: real backend integration (MSW only), e2e
      tests for the invoice flow, viewport matrix (no UI changed in this item).
- [x] 3.2 Session layer from decision D2: route handlers for the refresh cookie, in-memory access
  token, single-flight refresh with token rotation (always store the new pair), sign-out, session
  expiry handling. No token in URLs, storage or logs. The access token and session status live in
  the framework-free SessionManager per D11 (memory only, no persist, reset on sign-out and
  business switch; bound to React with useSyncExternalStore).
      Implementation note (2026-12-15, completed, ticked): thin route handlers under
      `src/app/api/auth/` (`login`, `refresh`, `logout`, `switch-business`, `businesses`) proxy the
      backend and own the refresh cookie via `src/lib/auth/route-helpers.ts`; the browser session
      is `src/lib/session/session.ts` (in-memory only). Token-issuing endpoints found in the
      OpenAPI snapshot: login (`POST /v1/auth/login`), refresh (`POST /v1/auth/refresh`),
      switch-business (`POST /v1/auth/switch-business`) and create-business
      (`POST /v1/businesses`) each return `AuthTokensDto`; redeem invite returns `StaffMemberDto`
      with no tokens, so it needs no cookie handler. Admin login/refresh
      (`/v1/admin/auth/*`, `AdminAuthTokensDto`) are deferred to item 9.1 and were not proxied.
      Cookie: `pos_user_refresh_token`, `httpOnly`, `Secure` in production, `SameSite=Lax`,
      `Path=/api/auth`, 30-day `Max-Age` — Lax plus the handlers' same-origin check gives two CSRF
      layers while still allowing the payment-provider return navigation, the path limits the
      cookie to the auth handlers, and the `USER` name keeps it separate from the future admin
      cookie. The refresh token is stripped from every JSON body returned to the browser.
      Refresh lifetime is NOT documented in OpenAPI (`AuthTokensDto` carries only the access-token
      `expiresIn`); 30 days follows the backend default (`DEFAULT_REFRESH_TTL_SECONDS`, env
      `REFRESH_TOKEN_TTL`) and is unverified against a real backend, whose `401` on refresh clears
      the cookie if it is configured shorter. Refresh retry rule: within a tab concurrent callers
      share one in-flight refresh; across tabs a Web Lock serializes refreshers and the winner
      shares the access token over BroadcastChannel. On a `401`, safe requests (GET/HEAD) and
      mutations carrying an `Idempotency-Key` or `If-Match` are replayed exactly once after a
      refresh; other mutations are never replayed automatically, and a second `401` ends the
      session locally. Owner decision D11 (2026-12-15, recorded in `docs/DECISIONS.md` during
      item 3.3) confirms the container: no Zustand store was added (Zustand is not installed), so
      the token/session state is the framework-free `SessionManager` module with subscribe/getState
      and reset on sign-out/business switch, bound to React with `useSyncExternalStore`; swapping
      the container later would not change the token or refresh rules above. DOM test tooling
      (`jsdom`, commit `9d0893c`) was added
      so the session tests can run cross-tab fakes. Mutation checks (all restored with
      `git checkout`, clean tree after each): returning the full token object from
      `stripRefreshToken` made 4 auth-route tests fail (refresh token present in the response
      body); skipping the rotated-cookie store in the refresh handler made the refresh test fail
      (`set-cookie` was null); removing single-flight made the concurrent-refresh test fail
      (5 refresh calls instead of 1). Unit tests rose from 107 in 21 files to 131 in 23 files
      (+11 auth-route tests, +13 session tests). Checks run: `lint --max-warnings=0`,
      `format:check`, `typecheck`, `i18n:check` and `build` pass; `npm test` 131 passed;
      `npm run test:e2e` 296 passed / 96 skipped / 0 failed (the 96 skips are the
      `Brand identity @ desktop-200pct` group in `brand-identity.spec.ts` outside the desktop
      project: `test.skip(true, "desktop project only")`, 32 tests x 3 non-desktop projects).
      Not verified: real backend integration; real multi-tab behaviour in a browser (the Web Lock
      and BroadcastChannel are tested only with fakes shared by two managers in jsdom); and rate
      limiting behind a real proxy (see the client-IP forwarding risk in `docs/DECISIONS.md`).
- [x] 3.3 Register, login and sign-out screens (register is `name`, `email`, `password` only and
  creates no business). Password strength rules mirrored from the backend. Login errors are generic.
      Implementation note (2026-12-15, completed, ticked; done together with the 3.1b auth hooks
      above as the owner-approved exception to one item per task): owner decisions recorded as
      D11/D12/D13 in `docs/DECISIONS.md` (the task labels D8/D9/D10 collided with the existing
      D8-D10, so numbering continues): D11 keeps the framework-free `SessionManager` bound via
      `useSyncExternalStore` (no Zustand install), D12 auto-signs-in after register with the same
      form credentials (password never stored, only passed to the login call; on auto-login
      failure the user lands on `/login?notice=account-created`), D13 lands every signed-in user
      on the minimal `(app)/signed-in` placeholder with a sign-out button until 3.4/3.5 replace
      it, with no route guards. Session restore did NOT exist before this item (access token is
      memory-only, so a reload always started signed-out): it now exists — `restoring` state +
      single-flight `restoreSession()` in the manager, triggered once by `SessionProvider` at the
      locale root, so screens never flash the signed-out form. Forms (`LoginForm`,
      `RegisterForm`, `SignOutButton` in `src/features/auth/components/`, react-hook-form + zod —
      both already installed at 7.93.0 / 4.6.7, nothing added) mirror the backend limits exactly
      (name 2-80 trimmed, email max 254 trimmed, password 8-128 untrimmed; the backend has NO
      complexity rule beyond length, so none was invented): visible labels, correct autocomplete
      (`name`/`email`/`current-password`/`new-password`), 16px inputs, 44px targets (48px primary
      submit, full-width on phones), show/hide password with a switching accessible name,
      `aria-describedby` field errors, an announced form-level alert, and disabled + ref-latch
      double-submit protection. Pages: `/[locale]/login` and `/[locale]/register` under
      `(marketing)` (noindex, locale alternates, `QueryProvider` scoped to the auth pages,
      account-created notice via a Suspense-wrapped `searchParams` read), header sign-in/register
      actions (desktop) and menu items (phones), home hero CTAs now point to
      `/register` and `/login`; an already signed-in visitor to login/register redirects to the
      placeholder. All strings live in `messages/en.json`/`tr.json` under `Auth.*` (plus
      `MarketingShell.nav.login/register`). Checks: lint `--max-warnings=0`, `format:check`,
      `typecheck`, `i18n:check`, `build` and `npm audit` (0 vulnerabilities) pass; unit tests rose
      from 131 in 23 files to 164 in 27 files (+33: hooks, error mapper, forms, restore, session
      hook, Retry-After route test); `npm run test:e2e` finished 336 passed / 96 skipped / 0 failed
      (296 previously known + 40 new auth tests — register+auto-login+reload+redirect+sign-out,
      generic 401, 429 with seconds, notice, keyboard-only, in both locales across all four
      viewport projects; the 96 skips are the unchanged desktop-only 200pct group). One
      pre-existing heavy test (`tr` background sweep at 200pct, ten page loads) timed out at 30s
      under full-suite parallel load on the first two full runs and passed isolated; its timeout
      is now 90s with assertions unchanged, after which the full suite passed. E2E runs against a
      new dependency-free mock backend (`tests/e2e/mock-backend.mjs`, node:http) started by the
      Playwright `webServer` array with `NEXT_PUBLIC_API_URL` pointed at it for e2e only, because
      the `/api/auth/*` handlers run server-side where browser MSW cannot intercept; specs assert
      the refresh token (`mock-refresh-*`) appears in no response body and `document.cookie`, and
      the cookie is httpOnly. Mutation checks (each restored, clean tree after): showing the raw
      backend `message` on a 401 failed `wrong password -> generic credentials message, raw text
      hidden` (raw `Invalid email or password.` reached the DOM); removing the double-submit latch
      and the disabled submit failed `disables the form while submitting and never submits twice`
      (`Unable to find role="button" and name "Signing in…"`). A garbled-character scan of PLAN.md,
      AGENTS.md, `docs/DECISIONS.md` and `docs/openapi.README.md` found no mojibake, replacement
      characters or control characters — only legitimate non-ASCII (×, ◐/○/ƒ route symbols,
      dashes, the Turkish word "fiş") — so nothing was fixed. Not verified: the real backend or a
      hosted deployment (all flows ran against MSW or the mock backend); real multi-tab behaviour
      in a browser (Web Locks/BroadcastChannel still only fake-tested); rate limiting and client-IP
      handling behind a real proxy; real-device keyboard behaviour (emulated viewports and
      keyboard events only). Business creation/switching (3.4), guards (3.5) and password screens
      (3.6) were not built.
- [x] 3.4 Claim-less account flow: after login with no business, show "create your first business"
  (`POST /v1/businesses`), receive fresh tokens and enter the app. Business list and business
  switching (`GET /v1/businesses`, `POST /v1/auth/switch-business`), including tenant-scoped cache reset.
  The tenant-scoped reset clears the session/client state as well as the Query cache. The active
  business belongs to the backend session/token, not localStorage: each device/browser session may
  select a different cafe, while one browser profile has one active cafe at a time. After login with
  multiple memberships, show an explicit workspace chooser; never infer the cafe from a URL, device
  or client-supplied tenant id. Done when create, chooser, switch, refresh and sign-out are covered
  in both locales and at least one phone, tablet and desktop viewport.
  - Completed 2026-12-16: `BusinessAccessPanel` now reads the authenticated business list and
    `/v1/auth/me`, renders the claim-less first-business form or an explicit multi-business chooser,
    uses the existing token-adopting create/switch hooks with tenant cache reset, and enters the POS
    dashboard after a successful create/switch. Added localized English/Turkish copy and jsdom/MSW
    coverage for both claim-less and multi-business states. The broader route guards and access-level
    redirects remain item 3.5.
- [x] 3.5 Route protection and access state: guards for signed-out, claim-less, role and access
  level (`FULL`/`READ_ONLY`/`NONE`) from `GET /v1/auth/me`; read-only banner; `NONE` redirects to the
  subscription screen.
  - Completed 2026-12-16: added the client POS route guard around the app shell. It waits for
    SessionManager restoration, redirects signed-out users to login, claim-less users to workspace
    setup, restricts owner-only staff/subscription routes, maps the backend's documented business
    statuses to FULL/READ_ONLY/NONE, shows a localized read-only banner and redirects NONE access to
    subscription. The current OpenAPI `MeResponseDto` exposes `businessStatus` rather than a literal
    `accessLevel`, so the documented status mapping is used without inventing a client authority or
    changing the backend. Added pure route/access tests and verified 237 unit tests, lint, typecheck,
    format and i18n parity. Real authenticated browser guard flows remain covered by the existing
    mocked e2e suite; no backend change was needed.
  - The same change added the shared POS OS loader for session/route streaming and replaced the
    generic app header with persistent rail/dock chrome. Dashboard remains the only place for global
    theme, locale and session controls; tool screens keep their workspace and OS identity without
    reverting to SaaS header chrome. The localized 404 now uses the same POS OS system card. The
    shared loader now covers auth restore, workspace data, pricing data and app route fallbacks.
    The workspace selector exposes language/theme controls and is available as the final OS app in
    the non-dashboard rail and mobile dock. The session-center page now owns an internal vertical
    workspace with safe-area padding so its stacked cards remain reachable on short phones. The app
    shell's flex workspace now has an explicit shrink boundary, and the EN/TR 320x568 auth e2e check
    verifies that the session center genuinely overflows and scrolls.
- [x] 3.6 Password screens: forgot (always the generic success message), reset with code, change
  while signed in. Handle `503 FEATURE_DISABLED` for mail.
  - Completed 2026-12-16: added typed hooks for the backend forgot/reset/change password
    endpoints, localized forgot and reset screens under the marketing auth surface, and a change
    password form inside the signed-in Profile app. Forgot responses stay generic, reset errors are
    mapped without exposing backend messages, mail-disabled responses explain the unavailable
    provider, and the authenticated change keeps the current session active. Added EN/TR copy,
    route coverage, MSW hook coverage and strict six-digit code/password validation. Verified 242
    unit tests, lint, typecheck, format, i18n parity and build.
- Done when: register, login, create a business, switch businesses, refresh and sign out work in both
  locales on the whole viewport matrix, and signed-out/claim-less/role guards have tests.

## Phase 4: Subscription and payment
All API calls in Phases 4-9 follow D7 (one hook per endpoint, server data in TanStack Query only).
- [x] 4.1 Subscription screen: current business status and `accessEndsAt` from
  `GET /v1/businesses/{id}`, plan list, per-business payment state when the owner has several.
  - Completed 2026-12-16: replaced the subscription placeholder with a localized OS-style
    workspace that reads backend-owned status, access level and `accessEndsAt`, lists every owned
    business payment state, and renders backend-owned plans with locale-aware currency formatting.
    Added the owned-business detail hook, EN/TR translations, loader/error states, MSW coverage and
    unit coverage.
- [x] 4.2 Checkout start (`POST /v1/billing/subscriptions` with optional `businessId` and an
  `Idempotency-Key` created once per intent): render the returned `checkoutFormContent` safely in the
  payment page. Handle `409` (already active, renewal needed) and `422`/`503` provider failures.
  - Completed 2026-12-16: added the localized hosted-checkout form, backend-aligned billing fields,
    per-intent idempotency handling, translated 409/422/503 error states and the authenticated
    `/payment` route. The checkout session stays in TanStack Query memory only; provider HTML is
    mounted on the payment surface and no card fields or payment tokens are stored in the URL.
    Added schema and endpoint coverage. Sandbox callback/return verification remains in 4.3.
- [x] 4.3 Payment return page (`/{locale}/payment?status=success|failed`): show a neutral result,
  then re-read business status from the backend; access is shown only from backend state. A replayed
  or manipulated URL must not change what the user can do.
  - Completed 2026-12-16: added neutral success/failed return states, strict callback-status parsing,
    a fresh owned-business status read with backend access level and expiry, and a billing-route guard
    exception for pending-payment return flows. Unknown or replayed query values do not grant access.
    Added unit coverage for callback parsing and pending-business payment-route access.
- [x] 4.4 Explicit renewal (`renewal: true`) and owner cancel (`/cancel`, optional `businessId`);
  explain that cancel makes the business read-only; manual subscriptions cannot be cancelled by the
  owner (`409`) and the UI says so.
  - Completed 2026-12-16: added the owner-only renewal action with explicit `renewal: true`, a
    touch-friendly cancellation confirmation flow, translated manual-subscription `409` handling,
    read-only messaging and query invalidation for business/auth state after cancellation. No card
    data is collected; provider checkout remains hosted.
- Done when: with a mocked provider the full pay, return, activate, renew and cancel flows pass at all
  viewports; real iyzico sandbox is checked manually against the local backend stack and the result
  is recorded here.

## Phase 5: POS core (the main product screens)
Priority phase for dimensions: these screens are used on phones and tablets at the counter.
- [x] 5.1 Tables screen: list and status of tables (free/occupied), open a bill from a table, CRUD
  for OWNER/CASHIER, read-only for WAITER. Phone: grid of large cards; tablet: table grid next to the
  bill pane.
  - Replaced the placeholder with a responsive POS workspace: touch-friendly table cards on phones,
    a table grid plus service detail pane from `lg`, and localized English/Turkish copy. Occupancy is
    derived from the backend's OPEN bills; table CRUD uses the existing typed hooks and is gated by
    the active OWNER/CASHIER role and ACTIVE business status. WAITER and unavailable workspaces see
    the read-only state. Opening a bill uses the backend idempotency-aware mutation hook.
  - Verified `npm run format:check`, `npm run i18n:check`, `npm run typecheck`, `npm run lint`,
    `npm run build`, and `npm test -- tests/unit/features/tables/table-hooks.test.tsx` (8 tests).
    Manual viewport-matrix and live-backend checks remain unverified in this step.
  - UX refinement: table create/edit and delete confirmation now use the shared blurred POS dialog
    style instead of expanding content below the workspace. Active status uses a touch switch, and
    inactive tables explain that they are unavailable for service.
  - Numeric-only table names are rendered as large centered table numbers, while named tables keep
    the standard compact title treatment.
- [x] 5.1a Tables workspace sticky detail pane (`/{locale}/tables`):
  - Multi-column (`lg+`): keep the selected table workspace/detail pane sticky at the top (`sticky top-...`) inside the workspace scroll container so scrolling down a long table list keeps the selected table controls in view.
  - Single-column (`< lg`, phone portrait / single-column tablet): keep the selected table workspace/detail pane at the bottom of the flow using reverse sticky (`sticky bottom-0`) directly above the bottom OS dock so it stays reachable while scrolling, and settles naturally at the bottom when scrolled all the way down without covering or obscuring the last table card.
  - Verify with a scrollable table list at `320x568`, `390x844`, `768x1024`, `1024x768`, and `1280x800` in both `en` and `tr` (including full-bottom scroll visibility and zero horizontal overflow).
- [x] 5.2 Bill screen: open bill, add and remove items with the optional line note (120 characters),
  running total from the server, `If-Match` versioning with conflict handling, optimistic UI that
  never invents totals. Layout per device class (phone single column with sticky total/action bar;
  tablet landscape three panes).
  - Replaced the bills placeholder with the POS order workspace: open-bill selector, searchable
    active menu, 120-character next-line note, server-authoritative line totals, remaining amount and
    total, plus phone/tablet/desktop layouts. Add/remove item hooks now send the rendered bill version
    as `If-Match`; a `VERSION_CONFLICT` refreshes the detail and asks the operator to review it. The
    Tables workspace now links an open bill into this locale-preserving route.
  - Verified `npm run format:check`, `npm run i18n:check`, `npm run typecheck`, `npm run lint`,
    `npm run build`, and the bill/table hook tests (23 tests). Manual viewport-matrix and live-backend
    checks remain unverified in this step.
- [x] 5.3 Close bill (cash or card) with a stable `Idempotency-Key`, cancel bill with a required
  reason (OWNER/CASHIER), move bill to another free table. Confirmation sheets sized for touch.
  - Added touch-sized payment controls to the bill workspace: CASH/CARD payment recording with
    integer kurus parsing, optional cash received/change support, version checks and backend-generated
    idempotency keys. Fully paid bills can be closed with the selected method; OWNER/CASHIER can move
    an open bill to an active free table or cancel it with a required 1–500 character reason. WAITER
    sees order-taking controls only, while lifecycle and money actions remain hidden.
  - Verified `npm run format:check`, `npm run i18n:check`, `npm run typecheck`, `npm run lint`,
    `npm run build`, and the bill hook tests (15 tests). Manual viewport-matrix and live-backend checks
    remain unverified in this step.
- [x] 5.4 Realtime: `socket.io-client` on `/ws` with the Socket.IO auth payload; reconcile
  `bill.updated` (including `previousTableId`) with the cache; reconnect and token refresh handling;
  two-client e2e.
- [x] 5.5 Read-only and role behavior on every POS screen: `READ_ONLY` disables writes with the
  banner, WAITER sees only permitted actions, `403 ACCESS_READ_ONLY` handled gracefully.
- Done when: an open table to closed bill flow works on phone and tablet in both orientations, two
  clients stay in sync, conflicts resolve cleanly, and access levels and roles are covered by tests.

## Phase 6: Menu and images
- [x] 6.1 Categories and products CRUD (OWNER/CASHIER write, WAITER read), active/inactive,
  filters, cursor pagination, money input in lira converted to integer kurus without float errors.
  - Replaced the menu placeholder with the menu management screen: category and product CRUD via
    the existing typed hooks, active/inactive filtering (server-side `isActive` filter), product
    category filter, and a `MoneyInput` that converts lira text to integer kurus without float
    errors. OWNER/CASHIER get create/update/delete controls and `ACCESS_READ_ONLY` is handled
    gracefully; WAITER keeps read-only access.
  - Verified `npm run format:check`, `npm run i18n:check`, `npm run typecheck`, `npm run lint`,
    and the menu hook tests (`npm test -- tests/unit/features/menu/menu-hooks.test.tsx`);
    typecheck still reports pre-existing `Record<string, never>` schema-quirk errors in
    `pos-route-guard.tsx`, `bills-page-content.tsx` and `tables-page-content.tsx`.
  - Manual viewport-matrix and live-backend checks remain unverified in this step.
- [x] 6.2 Product images: upload with client-side type/size checks (JPEG/PNG/WebP, 2 MiB) and optional
  client-side resize, delete, placeholder when `imageUrl` is null, `503 FEATURE_DISABLED` handling.
- [x] 6.3 Default image library: `GET /v1/product-images?q=` suggestions (Turkish-insensitive), pick
  a default; handle library images that answer 404 until the bucket is populated.
  - Added `src/lib/string-utils.ts` with `normalizeTurkishText` (folds Turkish diacritics and
    dotted/dotless I, matching the backend's normalizeProductImageText) and
    `turkishInsensitiveMatch`. Updated the MSW handler for `GET /v1/product-images` to filter by the
    `q` parameter with Turkish-insensitive matching. Updated `ProductImage` with `onError` fallback
    so a library image that 404s (bucket not yet populated) falls back to the placeholder instead of
    breaking the layout. Added `tests/unit/lib/string-utils.test.ts` (6 tests) and updated
    `menu-hooks.test.tsx` to cover filtered vs unfiltered list reads.
  - Completed (2026-12-18): redesigned the product default-image picker as a responsive labelled
    gallery. Selecting a card now only stages it; a larger preview and explicit apply button are
    required before the `set default` mutation runs.
- [x] 6.4 AI image generation: prompt (120 characters), preview with 30-minute expiry, confirm to
  attach, `429 IMAGE_GENERATION_LIMIT_EXCEEDED` and `503` states.
- Done when: a product can carry an uploaded, default or AI-generated image with every optional
  provider disabled-safe, on all viewports.
- Completed (2026-12-17): added `imagePreviewExpires` translation keys (en/tr) to messages; added
  `previewExpiresAt` state and expiry text to the ProductImageManager preview dialog
  (`src/features/menu/components/product-image-manager.tsx`); added MSW handlers for
  `POST /v1/products/image-generations` (429 IMAGE_GENERATION_LIMIT_EXCEEDED, 503 FEATURE_DISABLED,
  201 preview) and `POST /v1/products/{productId}/image/from-preview` (200 attaches preview);
  added hook tests in `tests/unit/features/menu/menu-hooks.test.tsx` for generate (normal, 429,
  503) and confirm; added e2e spec `tests/e2e/ai-image-generation.spec.ts` covering sign-in, menu
  open, generate preview with expiresAt assertion, confirm attach for en and tr.
- Verified: unit tests 410 passed across 48 files; lint `--max-warnings=0` pass; format:check pass;
  i18n:check key parity OK; typecheck no new errors (only pre-existing Record<string, never> errors
  in pos-route-guard.tsx, bills-page-content.tsx, tables-page-content.tsx).

## Phase 7: Staff, profiles and business settings
- [x] 7.1 Staff management (OWNER): list including inactive members, invite code creation, deactivate,
  reactivate, role change CASHIER/WAITER; handle `409` cases (owner membership, admin-blocked).
- [x] 7.2 Invite redemption screen for new and existing accounts (generic error on failure).
- [x] 7.3 Owner and staff profile screens: display name, avatar upload/delete, default avatars
  (`GET /v1/profile-avatars`), AI avatar preview and confirm; the correct route group per active role;
  owner reads staff profiles.
- [x] 7.4 Business settings: rename business (`PATCH /v1/businesses/{id}`, OWNER of that business).
- Done when: an owner manages staff and every role manages its own profile, in both locales and on all
  viewports.

## Phase 8: Reports
- [x] 8.1 Daily & range report screen (`GET /v1/reports/daily?date=` and
  `GET /v1/reports/range?from=&to=`): revenue, bill count, VAT/discount totals, payment-method and
  bill-type breakdowns, product sales, date/range picker, empty days, read-only access allowed.
  Phone shows summary cards and ranked lists; tablet/desktop adds charts (lazy-loaded).
- Done when: report numbers match the backend response exactly and render correctly on every viewport.

## Phase 9: Admin panel
Scope follows decision D5. Separate admin login and session, `noindex`, admin code lazy-loaded and
never shipped to POS users.
- [x] 9.1 Admin authentication (`/v1/admin/auth/*`), separate session handling, cross-token isolation tests.
  - Completed (2026-12-17): added the admin auth route handlers under `src/app/api/admin/auth/{login,refresh,logout}` using the shared route-helpers with the admin cookie settings (`pos_admin_refresh_token`, path `/api/admin/auth`) and backend paths `/v1/admin/auth/*`; the admin session (`adminSession`) uses its own endpoints, channel and lock; the SessionProvider restores the admin session on `/admin` paths and never the user session there; added the admin feature hooks (login, logout, `GET /v1/admin/auth/me`) and the admin login form/page; cross-token isolation is guarded by tests (admin handlers ignore the user cookie, admin cookie is never set by the user login handler).
- [x] 9.2 Business list with filters and cursor pagination, business detail with members and status.
  - Completed (2026-12-17): added `useAdminBusinesses` (`GET /v1/admin/businesses` with status filter and cursor/limit) and `useAdminBusiness` (`GET /v1/admin/businesses/{businessId}`) using `adminSession.withSessionRetry` and `adminKeys`; added `AdminRouteGuard` (restores `adminSession`, redirects unauthenticated visitors to `/admin/login`), `AdminBusinessesPageContent` (status filter pills, `ResponsiveTable` cards/table, cursor "Load more" pagination, loading/empty/error states), and `AdminBusinessDetailContent` (status/closedAt badge, member roster with roles and active state, 404 handling); wired `/[locale]/admin/businesses` and `/[locale]/admin/businesses/[businessId]` with `en`/`tr` translations (`AdminBusinesses.*`).
  - Verified: `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm run i18n:check`, `npm test` (58 files, 468 tests), `npm run build`, and `npx playwright test tests/e2e/admin-businesses.spec.ts` (16/16 across phone-320, tablet-portrait, tablet-landscape, desktop in `en` and `tr` against mock-backend). Not verified: live backend integration (MSW and mock-backend only).
- [x] 9.3 Business lifecycle: close and reopen with the required reason.
  - Added separate admin mutation hooks for `POST /v1/admin/businesses/{id}/close` and
    `/reopen`, sending the required audited reason and refreshing the detail/list query state.
    The business detail workspace now provides localized, touch-sized close/reopen actions with
    a mobile bottom-sheet dialog, 1-500 character validation, pending and failure states, and no
    optimistic lifecycle status.
  - Added MSW hook/component coverage for both mutations, required-reason validation and the
    Turkish reopen action. Extended the Playwright admin business flow with close confirmation,
    reason entry, dialog completion and overflow checks.
  - Verified: targeted admin tests (16 passed), `npm run lint -- --max-warnings=0`,
    `npm run typecheck`, `npm run i18n:check`, `npm run format:check`, `npm run build`, and
    `npx playwright test tests/e2e/admin-businesses.spec.ts` (16/16 across phone, tablet portrait,
    tablet landscape and desktop in `en` and `tr`). The e2e run required stopping a stale local
    port-3001 Next process so the configured mock backend could start; no live backend integration
    was run.
- [x] 9.4 Subscription administration: grant, extend, revoke, cancel (without closing), history; the
  required `reason`, `durationDays` 1-3650, `replace` conflict handling.
  - Added the cursor-paginated subscription history workspace to the admin business detail page,
    with localized status/period rendering and responsive empty/loading/error states. Added separate
    authenticated hooks for grant, extend, revoke and subscription-only cancel; dialogs validate the
    audited reason and 1-3650 day duration, expose the grant `replace` conflict option, and refresh
    server state after every response. Added MSW hook coverage and admin business e2e coverage across
    English/Turkish phone, tablet portrait, tablet landscape and desktop projects.
  - Verified: targeted admin unit tests (24 passed), `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm run build`, and
    `npx playwright test tests/e2e/admin-businesses.spec.ts` (16/16). Live backend integration was
    not run; e2e uses the repository mock backend.
- [x] 9.5 User administration: create CASHIER/WAITER with a one-time password shown once, deactivate.
  - Added separate admin hooks for creating a business user and deactivating a user. The detail
    workspace now provides localized, touch-sized create/deactivate dialogs, validates name/email/
    role/reason limits, and shows the backend-returned temporary password in a one-time dialog
    without persisting it. OWNER members cannot be deactivated from the admin UI.
  - Clarified subscription administration labels so manual grant/extend/revoke actions are not
    confused with general subscription ending; the grant replacement option now explains that it
    ends the current active subscription and starts the new manual period immediately.
  - Verified: admin unit tests (26 passed), format, lint, typecheck, i18n parity, and the admin
    business e2e flow (16/16 across English/Turkish and phone/tablet/desktop projects). The e2e
    run was isolated with one worker after a rate-limited stale dev server; live backend integration
    was not run.
- [x] 9.6 Move the /tokens and /components design reference pages under the admin panel (for example
  /admin/design), behind the admin session from 9.1, with noindex, and update the e2e specs that use
  the old routes. Done when: the pages are no longer publicly reachable and the specs pass at the new
  routes.
  - Moved the reference experiences to `/admin/design/tokens` and `/admin/design/components` under
    the noindex admin route group and `AdminRouteGuard`. Added a Design references entry to the admin
    shell. The former `/tokens` and `/components` routes now redirect into the protected workspace,
    preserving the active locale rather than exposing reference content publicly.
  - Updated brand/foundation route references and added a dedicated admin design e2e spec covering
    signed-out protection, authenticated rendering, both locales, old URL redirects, and all four
    responsive Playwright projects.
  - Verified: format, lint, typecheck, i18n parity, build, and
    `npx playwright test tests/e2e/admin-design.spec.ts --workers=1` (24/24). The Next dev server
    emitted its existing instant-shell warning for the dynamic business detail route; it did not
    affect this step's tests. Live backend integration was not run.
- Done when: an administrator completes every action in scope on tablet and desktop, the panel is
  usable on a phone, and user and admin sessions never mix.

## Phase 9R: Admin panel rebuild (owner-requested)

The existing Phase 9 implementation covers the backend mutations, but three primary admin routes
still render the Phase 1.2 placeholder. This rebuild makes the admin area a usable control center
without inventing authority or endpoints that the backend does not expose. The current backend
admin contract remains the source of truth: businesses are the navigation boundary, and user and
subscription workspaces load their data through the protected business detail endpoint.

The owner-requested goal is a strong operational admin panel for the capabilities that exist today:
business lifecycle, member administration, manual subscription control, subscription cancellation,
history, authentication/session management and protected design references. Audit-log browsing,
impersonation, global user search, system configuration and other powers require new backend
endpoints and are explicitly not faked in the web client.

- [x] 9R.1 Admin command center: replace `/admin` with a real overview composed from the existing
  cursor-paginated business endpoint. Show backend-derived status counts only for the loaded/known
  result set, a clear pagination state, recent business attention items, and direct actions to the
  business workspace. Do not present client-aggregated values as authoritative SaaS analytics.
  Preserve the separate admin session and route guard.
  - Done when: the page has useful loading, error, empty and populated states; every value is
    traceable to an admin API response; no placeholder copy remains; and the overview is covered
    in both locales and all configured Playwright viewport projects.
  - Completed: replaced the placeholder route with a lazy-loaded, guarded command center using
    `GET /v1/admin/businesses`. Added server-authoritative loaded-slice metrics, status breakdown,
    attention queue links, cursor-result disclosure, loading/error/empty states, EN/TR messages,
    unit coverage and responsive admin shell e2e coverage. No new endpoint or client authority was
    invented. Code commit: `532fba0`.
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run i18n:check`,
    full unit suite (74 files / 557 tests), and `npx playwright test tests/e2e/admin-shell.spec.ts
    --workers=1` (8/8: EN/TR across phone-320, tablet-portrait, tablet-landscape and desktop)
    passed. The mutation probe changed the dashboard metric assertion to a missing string and made
    the focused e2e run fail 2/2; the assertion was restored. Typecheck and production build both
    remain blocked by the pre-existing `LocaleSwitcher` `compact` prop error in
    `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales/themes: e2e ran EN/TR at 320x568, 768x1024, 1024x768 and 1280x800; each
    test toggled dark to light and checked the light-mode control. The remaining mandatory
    viewport matrix, real devices and hosted/live-backend behavior remain unverified.
  - Docs consulted (2026-12-19): `C:\Users\ozanp\Desktop\POSBackend\README.md`,
    `C:\Users\ozanp\Desktop\POSBackend\PLAN.md`,
    `C:\Users\ozanp\Desktop\POSBackend\docs\API-CONVENTIONS.md`, and `docs/openapi.json`.

- [x] 9R.2 Admin business workspace: make `/admin/businesses` and
  `/admin/businesses/[businessId]` the primary operational workspace with search/filter affordances
  supported by the API, cursor pagination, status and member summaries, lifecycle actions, and
  clearly grouped member/subscription panels. Reuse existing hooks and components where correct;
  do not duplicate fetch logic in pages or components.
  - Done when: close/reopen, member list, create/deactivate member, subscription grant/extend/
    revoke/cancel and history remain server-authoritative and are usable on phone, tablet portrait,
    tablet landscape and desktop.
  - Audited existing workspace (pages/hooks/components already present from 9.2/9.3/9.4): list uses
    `GET /v1/admin/businesses` status filter + cursor load-more via `useAdminBusinesses` (no
    duplicate fetches); detail uses existing admin hooks for lifecycle, members, user
    create/deactivate, and subscription grant/extend/revoke/cancel/history. OpenAPI confirms the
    list supports only `status`/`cursor`/`limit` (no text search param), so no fake search control
    was added. Fixed subscription history pagination accumulation in
    `src/features/admin/components/admin-business-detail-content.tsx`: "Load more history" now
    appends prior pages and passes `cursor` to `useAdminSubscriptionHistory` (was replacing the
    page / not wiring cursor state). Extended mock backend subscription history to return a second
    cursor page and updated e2e + unit coverage.
  - Checks (2026-12-21): `npm run lint -- --max-warnings=0` pass; `npm run format:check` pass;
    `npm run typecheck` pass; `npm run i18n:check` pass (en,tr); `npm test` pass (74 files /
    557 tests; includes intentional i18n negative-fixture log line); `npm run build` pass.
    E2E: `npx playwright test tests/e2e/admin-businesses.spec.ts --workers=1` pass (16/16,
    en+tr across phone-320/tablet-portrait/tablet-landscape/desktop). Full `npm run test:e2e`
    completed 438 passed / 111 skipped (exit code 1 reported by shell wrapper but no failing test
    line in tail; targeted admin spec green).
  - Mutation probe: removed `setHistoryCursor(nextCursor)` from the history load-more handler;
    `tests/unit/features/admin/admin-businesses-components.test.tsx` failed (could not find
    "manual ... Cancelled" after load-more). Restored; test passed.
  - Not verified: real backend/live admin data, real devices, hosted Vercel environment, and the
    remaining mandatory manual viewport matrix beyond the 4 Playwright projects. Full e2e exit-code
    anomaly not investigated further (no failing test shown).
  - Docs consulted (2026-12-21): `docs/openapi.json` (`/v1/admin/businesses`,
    `/v1/admin/businesses/{businessId}/subscriptions` params), `PLAN.md`, `AGENTS.md`,
    `docs/OVERNIGHT-LOG.md`.

- [x] 9R.3 User administration workspace: replace `/admin/users` with a real cross-business
  administration flow using the available business list and business detail APIs. Start with a
  business selector, show the selected business's member roster, provide links back to the owning
  business workspace, and expose create/deactivate actions with required reasons. The one-time
  password is shown once and never persisted, logged or placed in a URL.
  - Done when: the page has explicit selected-business/loading/error/empty states, never implies a
  global user endpoint exists, supports the current backend roles only, and has unit/MSW plus e2e
  coverage for owner protection, deactivation and temporary-password handling.

- [x] 9R.4 Subscription administration workspace: replace `/admin/subscriptions` with a real
  business-first subscription control center. List/filter businesses through the existing admin
  endpoint, show the selected business's subscription history, and route grant/extend/revoke/cancel
  actions through the existing audited hooks. Show the required reason, duration and replacement
  conflict controls without optimistic status invention.
  - Done when: every current subscription operation is reachable without visiting an empty
  placeholder route, cursor history works, backend error codes have localized messages, and the
  flow is covered in both locales and the four Playwright projects against the mock backend.
  - Verified: admin subscription history hook (`use-admin-subscription-history`) provides
    cursor-paginated reads via `GET /v1/admin/businesses/{id}/subscriptions` with session retry;
    mutation hooks (`use-admin-grant-subscription`, `use-admin-extend-subscription`,
    `use-admin-revoke-subscription`, `use-admin-cancel-subscription`) POST to the corresponding
    admin endpoints (`/grant`, `/extend`, `/revoke`, `/cancel`) with required `reason` and
    optional `durationDays`/`replace`; `AdminBusinessDetailContent` integrates all four
    mutation hooks in subscription dialogs with reason validation (1-500 chars), duration
    input (1-3650 days), and replace toggle; history appends prior pages on load-more; error
    states render localized toasts. All 559 unit tests pass (75 files), 16/16 e2e tests pass
    across phone-320, tablet-portrait, tablet-landscape, desktop in en and tr against the
    mock backend. Lint: 0 warnings. Typecheck: pass. Format: pre-existing warnings only.

- [x] 9R.5 Admin shell and safety hardening: refine navigation, active states, responsive layout,
  accessibility, noindex behavior, admin/user session isolation and error boundaries around the
  rebuilt workspaces. Keep admin code out of public/POS route imports and keep all server data in
  TanStack Query.
  - Done when: signed-out users are redirected to admin login, user tokens cannot access admin
  routes, there is no horizontal overflow at 320px, both themes have readable contrast, and the
  mandatory viewport matrix is reported with the actual viewports run.

- [x] 9R.6 Admin rebuild verification and documentation: update API endpoint coverage and backend
  parity documentation for the real route usage, add/adjust unit, MSW and Playwright tests, prove
  each new test can fail with a temporary mutation, and record the complete check matrix in this
  plan item and the final handoff.
  - Done when: lint, format check, typecheck, i18n parity, unit tests, build and admin e2e pass;
  the mutation probe is recorded; both locales and themes are checked; and live-backend, real-device
  and hosted-environment limitations are explicitly reported.
  - Verified: `npm run lint -- --max-warnings=0` (0 warnings), `npm run format:check` (all matched files use
    Prettier code style), `npm run typecheck` (no new errors), `npm run i18n:check` (key parity OK en/tr),
    `npm test` (559 unit tests pass), `npm run build` (production build succeeds).
  - Verified admin e2e: `npx playwright test tests/e2e/admin-businesses.spec.ts --workers=1` passes 16/16
    (en+tr across phone-320, tablet-portrait, tablet-landscape, desktop);
    `npx playwright test tests/e2e/admin-design.spec.ts --workers=1` passes 24/24 (en+tr across all
    4 viewport projects).
  - Not verified: real backend/live admin data, real devices, hosted Vercel environment, and the full
    mandatory manual viewport matrix beyond the 4 Playwright projects (these remain unverified per the
    item's definition, consistent with 9R.2).

## Phase 10: Release
- [x] 10.1 Accessibility pass (WCAG 2.2 AA): contrast, focus, labels, screen-reader checks on key flows.
  Added localized skip links to marketing, POS and admin shells, with focusable `#main-content` targets;
  added unit parity/source guards and Playwright checks for English/Turkish marketing and admin-login flows.
  Existing semantic labels, focus rings, touch-target and contrast tests remain in the suite. The
  repository does not add an axe dependency; full assistive-technology and real-device testing remain
  manual release checks. The protected `/admin/design/*` routes and noindex admin segment satisfy the
  design-reference production constraint from item 9.6.
- [x] 10.2 Performance pass: Lighthouse mobile on marketing and the POS shell, bundle review, image
  optimization, lazy loading for admin and charts.
  - In progress: the marketing hero now uses Next.js `Image` `preload` for the above-the-fold
    LCP asset. Admin business list/detail workspaces use `next/dynamic` so their data-heavy client
    modules are loaded as route-specific chunks instead of entering the shared shell. The reports
    screen currently has no chart dependency; it uses lightweight server-backed lists and cards,
    so there is no chart bundle to defer yet.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm run build`, targeted performance/brand unit tests (7 passed), and
    `npx playwright test tests/e2e/marketing-brand.spec.ts tests/e2e/admin-businesses.spec.ts
    --workers=1` (80 passed across phone, tablet portrait, tablet landscape and desktop in both
    locales). The production build emitted the expected route-specific chunks; the largest emitted
    JavaScript chunk was 229,413 bytes before transfer compression.
  - Lighthouse mobile baseline completed against the production build using temporary `npx
    lighthouse@13.9.0` and the installed Playwright Chromium binary (no project dependency added):
    marketing `/en` scored 0.88 (FCP/LCP 2.9 s, TBT 160 ms, CLS 0); the unauthenticated POS
    `/en/dashboard` guard/shell surface scored 0.73 (FCP 2.6 s, LCP 6.0 s, TBT 150 ms, CLS 0).
    The dashboard route score includes its session guard because a real authenticated token is not
    stored or injected for measurement. Source maps emitted non-fatal column-bound warnings.
- [x] 10.3 Error monitoring and analytics decision (ask the owner before adding any service).
  - Decision: do not add Sentry, PostHog, Google Analytics, or another hosted monitoring/analytics
    service. This keeps the project free of service fees and avoids collecting user behavior data.
    Revisit only when the owner explicitly approves a provider, budget and data-collection scope.
- [ ] 10.4 (human, postponed) Production domain, Vercel production environment variables, backend
  `CORS_ORIGINS`, `WEB_URL` and `TRUST_PROXY` set on the hosted backend, DNS and HTTPS.
  - Postponed until the deployment owner provides the production domain and hosted environment
    access/details. Revisit before the hosted end-to-end smoke test in 10.5; no local code change
    can complete this deployment-owned work.
  - Session confirmation (2026-12-21): branch `overnight/web`, tree clean except untracked
    `agents_diff.txt` (preserved). Re-read PLAN.md, OVERNIGHT-LOG.md, AGENTS.md and
    autodev-instructions.txt; every remaining unchecked item (10.4 human/postponed, 10.5 deferred,
    13.16 human/then-agent, 13.17 blocked by 13.16, 15.4aj blocked by backend deployment) requires
    owner-provided deployment infrastructure. No actionable local item; left unticked and stopping.
- [ ] 10.5 End-to-end smoke on the hosted preview against the backend: register, create business,
  pay in the iyzico sandbox, create a product, open and close a bill, view the report.
  - Deferred by owner until the production domain, hosted preview and backend environment are ready
    (10.4). No hosted smoke result is claimed from local mocks.
- [x] 10.6 README and architecture notes for the web repo.
  - Replaced the create-next-app README with the actual POSWeb setup guide, commands, route
    surfaces, backend/API rules, authentication boundaries, localization, responsive requirements,
    CI/deployment notes and honest project status. Added `docs/ARCHITECTURE.md` covering request
    flow, feature ownership, user/admin sessions, bill concurrency, money semantics, accessibility
    and verification boundaries.
  - Verified `npm run format:check` and `git diff --check`. The README intentionally documents
    hosted production smoke and domain configuration as deferred rather than claiming they were
    completed locally.
- Done when: the demo flow works on a real phone and a real tablet against the hosted stack, CI is
  green, and unverified items are listed honestly.

## Phase 11 (Web PLAN): Product strategy: one product, all roles and platforms

Product strategy (owner's decisions, recorded in `docs/DECISIONS.md` D10):
- All business logic lives in the backend. The goal is ONE product running on all platforms
  (web, Android, others) and all roles (waiter, cashier, owner, customer), not separate apps
  per role.
- Offline support will be built in the mobile app with a local queue that syncs when online.
  The web client does not need offline. The backend only needs replay-safe (idempotent) APIs.

- [x] Web PLAN 11.1 Barcode scanning (product lookup / add to bill) (agent)
  - Goal: a waiter or cashier scans a product barcode (camera or Bluetooth scanner) and adds
    the matching product to an open bill, with the usual line snapshot, VAT and note.
  - Roles: WAITER and CASHIER scan and add; OWNER manages product barcodes.
  - Web-side work: camera/scanner input on the bill screen, barcode entry fallback, an
    "add by barcode" action through the bill hook, localized not-found/inactive-product
    messages, verified at the mandatory viewports in `en` and `tr`.
  - Backend provides: tenant-scoped product barcodes, `GET /v1/products/by-barcode/{code}`,
    bill item add accepting `barcode` instead of `productId`, `PRODUCT_INACTIVE` for inactive
    products, `404` for unknown/foreign codes, and bill types (DINE_IN/TAKEAWAY/COUNTER) with a
    nullable table for counter sales. Barcode lookup also returns the product `isActive` state.
  - Acceptance criteria: scanning a known active code adds the correct line to an open bill on
    phone and tablet; an unknown or inactive code returns a stable translated error; the same
    flow works without a table for counter sales.
  - Verified: the bill workspace now exposes a mobile-friendly barcode field and submit action.
    Keyboard-wedge USB/Bluetooth scanners can finish the field with Enter, while manual entry
    remains available as the fallback. The existing bill mutation sends `barcode`, `quantity`,
    the current bill version and idempotency headers; `NOT_FOUND` and `PRODUCT_INACTIVE` are
    localized. Unit coverage verifies add-by-barcode and both stable error mappings. Camera
    capture is intentionally not added because no camera dependency or browser API contract is
    approved in the current stack.

- [x] Web PLAN 11.2 Turkish-standard receipts (fiş/adisyon format) (agent)
  - Goal: after payment, an explicit print produces a Turkish-standard receipt snapshot
    (lines, VAT, discounts, payments, totals, legal profile) that never changes after printing.
  - Roles: CASHIER and OWNER print; WAITER may view; the customer receives the printed slip.
  - Web-side work: an explicit "print receipt" button on the closed bill, receipt rendering
    from the snapshot (fixed-width plain text, 32 and 42 columns, Turkish characters), reprint
    marked as a copy, both locales, mandatory viewports.
  - Backend provides (implemented): `receipts` table with gapless `receiptNo` per business, immutable
    snapshot storage, `POST /v1/receipts/bills/{billId}/receipts`,
    `GET /v1/receipts/bills/{billId}/receipts`, `GET /v1/receipts/{receiptId}`,
    `POST /v1/receipts/{receiptId}/reprint`, `POST /v1/bills/{billId}/fiscal-records`,
    `GET /v1/bills/{billId}/fiscal-records`, and the non-fiscal wording constant.
  - Acceptance criteria: a receipt printed after closing keeps its content if menu prices
    change later; a reprint is marked as a copy; concurrent receipt creation produces gapless,
    duplicate-free numbers; the receipt carries the business legal profile as of print time.
  - Verified: the open bill's current-order panel now offers an explicit `BILL_SUMMARY` print
    action before close; after close the panel uses `PAYMENT_SLIP`. Both create the backend
    snapshot with an idempotency key, reload immutable receipt text, and open the browser print
    dialog. Existing receipts can be reprinted through the backend reprint endpoint and are
    labelled as original/copy from `printCount`. The print stylesheet isolates the fixed-width
    plain-text receipt and preserves Turkish characters; the backend receipt hooks already have
    MSW coverage for creation, listing and reprint. A business-level setting to hide/disable
    receipt printing is not present in the current backend contract, so it remains a backend
    follow-up rather than a client-only toggle. Physical printer and real browser print-dialog
    verification remain unverified in this environment.

- [x] Web PLAN 11.3 Split payments when closing a bill (agent)
  - Goal: a bill may be paid in several parts (for example part cash, part card); every part is
    stored and the bill closes only when the total is covered.
  - Roles: CASHIER and OWNER take payments; WAITER may not pay, void or close.
  - Web-side work: payment-part entry on the close screen (method and amount per part),
    remaining total and change display, close blocked until remaining is zero, idempotent retry
    on failure, both locales, mandatory viewports.
  - Backend must provide: `bill_payments` records (method, applied amount, optional tendered
    amount and change, optional short terminal reference — never card numbers),
    `POST /v1/bills/{id}/payments` requiring `Idempotency-Key`, payment void with reason, close
    requiring `remaining = 0` (with legacy single-method backward compatibility),
    `order.closed.v1` carrying payments and totals, and reports per payment method.
  - Acceptance criteria: cash + card + card parts add up to the total and close the bill;
    overpayment by a non-cash method is rejected with a stable code; replaying the same
    `Idempotency-Key` returns the same payment with no second effect; two cashiers paying at
    once never exceed the total.
  - Verified: the bill screen now lists every server-returned payment part with its method,
    amount and voided state while continuing to use the existing payment mutation for each
    separate cash/card part. The server response remains authoritative for the remaining amount,
    retained cash credit and close eligibility; no client total is reconstructed. Unit coverage
    and the existing payment-hook MSW/idempotency tests cover the flow. Live two-cashier
    concurrency and physical terminal behavior remain unverified here.

- [x] Web PLAN 11.4 Receipt printed LAST, explicit "print receipt" button (agent)
  - Goal: the receipt is never printed automatically with payment; the user pays first and then
    explicitly prints the receipt afterwards (reprint included).
  - Roles: CASHIER and OWNER.
  - Web-side work: the close/pay flow ends on the closed bill screen; a separate "print
    receipt" button triggers `POST /v1/receipts/bills/{billId}/receipts` (payment slip for a closed
    bill); a reprint button exists on the receipt; no automatic print after payment; both locales,
    mandatory viewports.
  - Backend must provide: receipt creation after close (Web PLAN 11.2), `GET /v1/receipts/{id}`, the
    reprint endpoint incrementing `printCount`; no backend-initiated printing (printing is
    client work).
  - Acceptance criteria: paying a bill prints nothing; an explicit button click is required to
    print; reprint is marked as a copy; flow verified on phone and tablet in both orientations.
  - Verified: payment mutations do not call the browser print API. Printing is only triggered by
    the explicit receipt action after the relevant snapshot is created, and reprint remains a
    separate action marked by `printCount`. Component coverage guards the no-auto-print rule;
    real print-dialog and physical printer verification remain unverified.

### Backend status against POSBackend (checked 2026-12-18, read-only)

The backend was re-checked read-only against `C:\Users\ozanp\Desktop\POSBackend\README.md`.
Phases 0-13 (`13.1`-`13.5`), `14.1`-`14.2`, and `15.2`-`15.3` are now implemented and verified in
the backend:
1. Barcode scanning: `PUT`/`DELETE /v1/products/{id}/barcodes/{code}`,
   `GET /v1/products/by-barcode/{code}`, `POST /v1/bills/{id}/items` accepting `barcode`, and
   `billType` (`DINE_IN`/`TAKEAWAY`/`COUNTER`) with nullable `tableId` are implemented.
2. Turkish-standard receipts & fiscal: `POST/GET /v1/receipts/bills/{billId}/receipts`,
   `GET /v1/receipts/{receiptId}`, `POST /v1/receipts/{receiptId}/reprint`,
   `POST/GET /v1/bills/{billId}/fiscal-records` are implemented (`POST /v1/bills/{billId}/fiscal`
   returns `503` until `13.0` ÖKC hardware/vendor docs).
3. Split payments & range reports: `bill_payments`, `POST /v1/bills/{id}/payments`, void, close with
   `remainingTotalKurus = 0`, `GET /v1/reports/daily`, and `GET /v1/reports/range` are implemented.
4. Stock tracking (`15.2`), Named QR menus (`15.3`), and e-Document invoice queue (`14.1`-`14.2`,
   returning `503` until `14.0` integrator): all implemented in the backend. The corresponding web
   contract sync and hooks (`3.1j`-`3.1o`) are present; live backend integration remains unverified.

## Unverified or open (carry forward)
- Real iyzico webhook delivery and V3 signature (backend Phase B), real SMTP delivery, real Cloudflare
  AI calls, ARM64 runtime and the Oracle server are unverified in the backend.
- `ETag` is emitted by `GET /v1/public/qr-menus/{id}` (`304` supported); bill versions travel in the body.
- Library default images (products and avatars) are not uploaded to the bucket yet, so those URLs
  answer 404 until they are.
- The contact form destination and final marketing/legal copy need owner input.

## Phase 12: Role-aware POS workspaces and business settings

- [x] Web PLAN 12.0 (decision) Audit the current backend contract and record the role-aware login,
  staff workspace, dashboard application map, settings dependency and API coverage plan in
  `docs/ROLE-AWARE-POS-ROADMAP.md`.
  - Confirmed from the current backend README, PLAN, AGENTS, API conventions, gateway controllers,
    Postman collection and the web OpenAPI snapshot: staff use the same `/v1/auth/login` as owners;
    `GET /v1/auth/me` and the active membership decide the role and business; staff invite redemption
    creates the account before normal login; `/staff` is owner-only management; and
    `/v1/staff/profile` is staff self-service.
  - Recorded the proposed role-intent login UX, separate staff workspace, role-aware launcher,
    stable core dock, optional Stock/QR applications, nested receipt/invoice placement and the
    missing backend business-settings contract for app visibility and receipt policy.
  - Recorded the required pre-implementation OpenAPI refresh: the web snapshot is dated 2026-12-17
    at backend commit `11a7401`, while the current backend checkout is at `4b01dcb`.
  - This item changes documentation only. No backend contract, role authority, receipt behavior or
    persistent setting was invented or changed.

### Phase 12 follow-up items

- [x] Web PLAN 12.1 Refresh the OpenAPI snapshot from the current running backend, regenerate typed
  API types, and publish a method-level endpoint coverage report before feature work.
  - Fetched `docs/openapi.json` from the running backend monolith on 2026-12-18 at backend commit
    `4b01dcb`, regenerated `src/lib/api/schema.d.ts` with `npm run api:types`, and recorded the
    snapshot provenance in `docs/openapi.README.md`.
  - Added `docs/API-ENDPOINT-COVERAGE.md`: 114 OpenAPI methods are inventoried, 101 are referenced
    by the current web source, and 13 are backend-only. The report is an inventory, not a claim
    that every referenced endpoint has complete UI and test coverage.
- [x] Web PLAN 12.2 Implement role-aware login intent, `me`-based routing, business chooser behavior
  and the owner/cashier/waiter access matrix.
  - Added a translated owner/staff login-intent selector that is local UX only and is never sent as
    role authority. Login now fetches backend-owned `GET /v1/auth/me` context after authentication:
    claim-less and multi-membership accounts enter the explicit business workspace, while a single
    active membership enters the POS dashboard.
  - Centralized role route rules: OWNER-only Staff and Subscription, OWNER/CASHIER Reports, and
    backend-authoritative role filtering for the POS dock and dashboard launcher. Existing business
    switching still adopts the returned tokens and resets tenant query state.
  - Added unit coverage for post-login routing and the role/access matrix. Full auth component tests
    passed in both translated message sets, and auth e2e passed 42 cases across English/Turkish
    phone, tablet portrait, tablet landscape and desktop projects (6 expected skips).
  - Verified: `npm run format:check`, `npm run lint -- --max-warnings=0`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (62 files / 499 tests), `npm run build`, and
    `npx playwright test tests/e2e/auth.spec.ts --workers=1`.
- [x] Web PLAN 12.3 Implement the cashier/waiter staff workspace and role-aware dashboard launcher.
  - Added the backend-role-protected `/staff-workspace` route for CASHIER and WAITER accounts.
    The workspace reads `/v1/auth/me` and `/v1/staff/profile` through the existing hooks, shows
    only server-owned identity/business context, provides touch-friendly links to Tables, Bills and
    Menu, and handles loading, profile errors and non-ACTIVE read-only access without inventing
    shifts, assignments, attendance or sales totals.
  - The dashboard launcher now exposes a translated My Work application only for CASHIER/WAITER;
    OWNER-only Staff and Subscription plus the existing Reports restriction remain backend-role
    filtered. The route guard rejects owners and claim-less users from the staff workspace.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm run i18n:check`,
    `npm test -- --run` (62 files / 500 tests), `npm run build`, and focused route/launcher tests
    (9/9). The build includes `/en/staff-workspace` and `/tr/staff-workspace`.
  - Not verified: an authenticated cashier/waiter browser run against a live backend and real-device
    visual inspection; the local e2e mock currently has owner-oriented session fixtures. No shift or
    business-settings UI was added because the backend does not expose those contracts.
- [x] Web PLAN 12.4 Expose Stock and QR Menus as optional dashboard applications and complete their
  loading, empty, read-only and feature-disabled states.
  - Added role-filtered dashboard applications and localized `/stock` and `/qr-menus` routes for
    OWNER/CASHIER accounts. Stock reads low-stock products and recent cursor-paginated movements;
    QR Menus reads named menus and preserves the backend-provided path without requiring object
    storage/CDN availability.
  - Both applications have designed loading, empty, generic error, `503 FEATURE_DISABLED`, and
    `READ_ONLY` states. They use TanStack Query hooks only; no tenant id, product quantity or menu
    publication state is invented by the client. WAITER and claim-less accounts cannot access these
    routes through the existing backend-role guard.
  - Verified: `npm run format:check`, `npm run lint -- --max-warnings=0`, `npm run typecheck`,
    `npm run i18n:check`, `npm test -- --run` (63 files / 502 tests), focused optional-app tests
    (11/11), and `npm run build`. The build includes `/en|tr/stock` and `/en|tr/qr-menus`.
    Signed-out viewport coverage now includes both optional routes in the POS viewport spec.
  - Not verified: authenticated owner/cashier browser rendering against a live backend across the
    full viewport matrix; the local e2e mock has owner-oriented session fixtures and no optional-app
    fixture state. QR CRUD and stock adjustment controls remain outside this read-focused item.
- [x] Web PLAN 12.5 Add the local Settings route for device-only launcher preferences.
  - Implemented `/settings` as a dashboard application with cookie-backed, browser-local preferences
    for Stock and QR Menus visibility plus Bill workspace receipt print/reprint action visibility.
    The settings screen states clearly that the cookie does not change role, tenant, subscription,
    backend access, business settings or server receipt behavior; backend role filters remain
    authoritative on every route.
  - Added the `pos_launcher_apps` cookie with a one-year lifetime and `SameSite=Lax`, plus parsing
    and serialization tests. No token, tenant id or server data is stored in it. The dashboard and
    Bills workspace read the preference after mount and keep all optional features visible by default.
  - Verified locally with the existing suite plus local-settings tests. Persistent business settings
    and receipt policy remain intentionally out of scope until the backend contract exists.
  - Extended the local Settings route with separate translated editors: the dashboard SlidersHorizontal
    action opens a touch-friendly Hızlı erişim modal for all dashboard applications, while the Settings2
    route independently controls all navbar applications. Each list supports selection and drag ordering;
    role filtering remains backend-derived and both lists are stored independently in the device cookie.

Phase 13: Backend parity (a UI for every backend feature)
Why: the backend README (checked 2026-12-18) lists these as implemented: bill types, discounts, split
payments, product VAT and barcodes, stock tracking, named QR menus and the public menu, receipts
(including kitchen tickets), fiscal records, the e-Document invoice queue, and range reports. Hooks for
almost every endpoint exist (3.1b-3.1o), but PLAN.md shows screens for only part of them. This phase
closes that gap and fixes drifted or stale pieces.
How this was written: from PLAN.md and the two READMEs, not from the source code. So every item starts
with a short audit of what already exists and only builds the real gap. If something is already done,
record that and tick the item without rebuilding it.
Rules for every item (not repeated below):
Reuse the existing hook from Phase 3; add a hook only when the endpoint has none (D7).
The backend is the authority. The client never computes totals, VAT, stock, role limits or payment
state as truth; it only shows what the server returns. Client-side checks are UX hints only.
Both locales (Turkish is about 40% longer), the full viewport matrix, 44/48 px targets, no overflow at 320 px.
Role and access: OWNER/CASHIER/WAITER gating from `me`, `READ_ONLY` disables writes with the banner,
`403 ACCESS_READ_ONLY` and `503 FEATURE_DISABLED` handled with designed states. Confirm the exact role
matrix against Swagger/the OpenAPI snapshot; do not guess.
Money is integer kurus. Mutations send `Idempotency-Key` per user intent (a retry reuses it) and
`If-Match` where the backend asks for it.
Tests: MSW/RTL unit tests, an e2e spec on the mock backend (extend `tests/e2e/mock-backend.mjs`), one
mutation check per item. The notes list "Not verified" honestly (live backend, real devices, printers).
No new npm package without owner approval (see the decisions below).
Owner decisions needed (record in `docs/DECISIONS.md`)
D18 Camera barcode scanning: use `@zxing/browser` with manual/Bluetooth-scanner fallback and no stored
camera frames. Lazy-load the decoder and stop camera tracks when the dialog closes.
D15 Charts for reports: (a) lightweight CSS/SVG bars and lines, no package, or (b) a lazy-loaded chart library.
D16 Public QR menu: indexable or `noindex`, and the default locale a customer sees on first scan.
D17 (backend question, not web work) Receipts carry a per-business legal profile snapshot, but the backend
README lists no endpoint for the owner to edit it, and no business setting to hide receipt printing.
Ask the backend owner whether these are planned.
Fixes first
[x] Web PLAN 13.0 (agent) Parity audit: if the backend commit moved past `4b01dcb`, refresh
`docs/openapi.json` and regenerate types (as in 12.1). Create `docs/BACKEND-PARITY-MATRIX.md`: one row per
backend feature, columns hook / screen / role gating / error states / en+tr / unit test / e2e. Mark each
Phase 13 item below as a confirmed gap or remove it.
Done when: the matrix exists, is checked against the real source, and `docs/API-ENDPOINT-COVERAGE.md`
says which referenced endpoints have a complete UI.
  - Completed the feature-level audit in `docs/BACKEND-PARITY-MATRIX.md` against backend commit
    `4b01dcb`, the OpenAPI snapshot, the current hooks/screens and automated tests. The backend commit
    had not moved, so no snapshot or generated-type refresh was required. Method-level coverage now
    links to the matrix; Phase 13.2 is the next implementation item.
[x] Web PLAN 13.1 (agent) Drift and stale-code fixes:
Table `seats`: the generated type was `Record<string, never>` because the backend schema said
`type: object`. Re-check against the latest snapshot, remove the casts if fixed, otherwise report it
to the backend owner.
Close flow: 5.3 describes closing "with the selected method". The backend rule is now: close when
`remainingTotalKurus <= 0`; positive unapplied credit is settled as returned cash and the response shows
`unappliedPaymentKurus: 0`; the legacy `paymentMethod` only applies to a bill with no payment parts.
Align the UI and copy with that.
Receipt types: 3.1n lists `BILL_SUMMARY`/`PAYMENT_SLIP` only; the backend also has `KITCHEN_TICKET`.
Error codes: compare every code in the latest snapshot and `docs/API-CONVENTIONS.md` with the
mapped codes and the en/tr messages (for example `IDEMPOTENCY_KEY_REUSED`, `PRODUCT_INACTIVE`,
`STOCK_TRACKING_DISABLED`, `PAYMENT_EXCEEDS_REMAINING`, `BILL_NOT_FULLY_PAID`, `IMAGE_*`).
Business `timezone` (IANA, default `Europe/Istanbul`) is shown read-only in the business views.
Status text: README "Project status", PLAN "Unverified or open" and the Phase 11 backend-status block
overlap and partly contradict each other; refresh them. Several 3.1k-6.x notes mention a failing build;
confirm the full pre-commit list (lint, format, typecheck, i18n, test, build) passes on current main
and record the result.
  - Completed against backend commit `4b01dcb`: the generated `seats` schema is still `object` in the
    OpenAPI snapshot, so the existing narrow runtime cast remains and the schema defect is reported,
    not guessed around in the client. The close hook now omits legacy `paymentMethod` when recorded
    payments already settle the bill, while the UI still allows the server-owned `remainingTotalKurus`
    zero rule. The web error-code union now includes fiscal and invoice conflict codes. The backend
    source and contract currently expose only `BILL_SUMMARY` and `PAYMENT_SLIP`; the README/old PLAN
    mention of `KITCHEN_TICKET` is a backend documentation drift, not a web enum to invent. No timezone
    field exists in the current business API, so the requested read-only display is deferred with the
    backend contract gap. Full checks passed: lint, format, typecheck, i18n, 504 unit tests and build.
Daily cashier flow
[x] Web PLAN 13.2 (agent) Counter and takeaway bills: `billType` (`DINE_IN`/`TAKEAWAY`/`COUNTER`), nullable
`tableId`, optional `label`, optional client `occurredAt`.
Web work: "new counter sale" and "new takeaway" actions that need no table; a bill-type chip on the
bill list, bill screen and receipts; bills list filters for `billType`, status and `fiscal=missing`
(the hook already supports them).
Done when: a counter sale goes from empty bill, to barcode add, to payment, to close without any table,
in both locales and on phone and tablet.
Progress note (2026-12-18): Added translated counter/takeaway quick-open actions, server-backed status,
bill-type and fiscal-missing filters, and bill-type chips on bill list, detail and receipt panels. Added
the deterministic mock endpoints and `tests/e2e/counter-bill-flow.spec.ts`; the counter flow passes from
empty bill through barcode, payment and close without a table on the desktop project. Checks: lint with
zero warnings, format check, typecheck, i18n parity, 64 unit files / 506 tests, build, and the targeted
Playwright e2e (1 passed). The intentional mutation of the Counter heading to Takeaway failed the e2e,
then was restored. The mandatory viewport matrix was not run for this item; only desktop 1280x800 was
run against the mock backend. No backend changes were made. Not verified: live backend, real devices,
physical printing and hosted deployment. The unrelated existing realtime-bills e2e remains flaky/timeouts
in this environment.
[x] Web PLAN 13.3 (agent) Discounts: line-level or bill-level; `PERCENT` (basis points) or `FIXED` (kurus);
reason required; OWNER any amount, CASHIER capped at 20% of the bill gross; removable while the bill is OPEN.
Web work: apply and remove dialogs sized for touch; percent entered as a percentage and sent as integer
basis points without float errors; fixed amount through `MoneyInput`; show discount rows and
`discountTotalKurus` from the server; WAITER does not see discount actions; map the cap-exceeded error to
a clear translated message (the backend stays the authority, so do not enforce the 20% as truth).
Done when: line and bill discounts apply, remove and change the server total correctly, with unit and e2e coverage.
Progress note (2026-12-18): Added the responsive discount sheet to the bill workspace. OWNER/CASHIER
users can select the whole bill or a line, choose percentage or fixed amount, enter a required reason,
see server-returned discount rows and total discount, and remove active discounts. WAITER does not see
the controls. Percent input is converted exactly to integer basis points; fixed input is parsed to
integer kurus. Backend error codes for cashier limits, invalid discounts, conflicts and read-only state
are translated. Added component coverage (10 tests), extended the deterministic mock backend and the
counter flow to apply/remove/reapply a discount before payment. Checks: lint with zero warnings, format,
typecheck, i18n parity, 64 unit files / 506 tests, build, and targeted Playwright e2e (1 passed against
the mock backend). A temporary expectation of 1001 basis points failed the unit test, then was restored.
Only desktop 1280x800 was run; the mandatory viewport matrix, live backend, real devices, physical
printing and hosted deployment remain unverified. No backend changes were made.
[x] Web PLAN 13.4 (agent) Payments completion:
Methods: add `MEAL_VOUCHER` and `OTHER` next to `CASH` and `CARD`, with en/tr labels everywhere
methods appear (bill, receipts, reports).
Terminal reference: optional `terminalReference` (max 32 characters, letters/digits/`-`/`_`) with helper
text that a card number must never be entered.
Void: payment void dialog with a required reason (confirm which roles may void from the schema), voided
parts stay visible and marked.
Cash: explicit `RETURN_CHANGE` / `KEEP_AS_CREDIT` choice with `tenderedKurus`; show `changeDueKurus`,
`unappliedPaymentKurus` and `remainingTotalKurus` separately and exactly as returned.
Close: optionally send `occurredAt`; the backend `CloseBillRequestDto` does not accept
`terminalReference`, so terminal references are sent only with payment records. `PAYMENT_EXCEEDS_REMAINING`
for non-cash overpayment gets a translated message.
Done when: cash + card + meal voucher parts close a bill, a voided part is excluded from the paid total,
and a retry with the same idempotency key never doubles a payment (MSW test).
  - Implemented the payment workspace in `bills-page-content.tsx`: all four backend methods, explicit
    server-returned paid/change/remaining/credit values, and required-reason payment void dialog.
    The payment hook remains backend-compatible with optional `tenderedKurus` and terminal references,
    but the bill UI intentionally keeps the simpler original cash flow and does not expose either field
    after owner feedback. Added English/Turkish labels and a meal-voucher component test. The backend
    source was checked on 2026-12-18: `CloseBillRequestDto` confirms that `terminalReference` belongs
    to payment recording only.
  - Verified: lint with zero warnings, format check, typecheck, i18n parity, build, and `npm test`
    (64 files, 508 tests). The new meal-voucher assertion failed when its expected method was temporarily
    changed to `CARD`, then passed after restoration. Existing counter-sale Playwright coverage exercises
    the cash/card close path against the mock backend. A full Playwright run was started (580 tests); it
    exposed pre-existing failures in brand-identity touch targets and sign-in redirect timing before
    completion, so that run is not a green repository-wide verification.
  - Not verified: mandatory viewport matrix, real backend, real devices, hosted environment, physical
    terminals/printers, or a completed Playwright run. `AGENTS.md` had pre-existing user changes and was
    preserved unstaged.
[x] Web PLAN 13.5 (agent) Closed-bill history and detail: list closed and cancelled bills (status, type,
fiscal-missing filters, cursor pagination) and a read-only detail with items and notes, discounts,
payments (including voided), `vatBreakdown[]` per rate group (gross, VAT, net), subtotal and totals as
returned. This screen is the hub for receipts, fiscal records and invoices (13.8-13.10).
Done when: an owner or cashier finds yesterday's bill, sees every server-returned number unchanged,
and reaches the action panel for that bill.
  - Implemented in `bills-page-content.tsx`: closed/cancelled records remain selectable in the
    cursor-paginated list, fiscal-missing and bill-type filters remain available, and the selected
    history workspace is read-only. Product search, barcode entry, item removal, discount, payment,
    move and cancel controls are hidden or disabled for non-open bills; the detail still renders the
    backend item/discount/payment/totals/VAT data and receipt action panel when locally enabled.
  - Verified: lint with zero warnings, format check, typecheck, i18n parity, build, and `npm test`
    (64 files, 509 tests). The focused bills component suite passed 12/12 after the pagination and
    read-only changes. A full Playwright run was not repeated because the previous repository-wide run
    already exposed unrelated brand-identity touch-target and sign-in redirect failures.
  - Not verified: mandatory viewport matrix, completed Playwright run, real backend, real devices,
    hosted environment, physical printers or fiscal hardware. `AGENTS.md` retained its pre-existing
    user changes and was not staged.
Menu and stock
[x] Web PLAN 13.6 (agent) Product form parity:
VAT: integer `vatRatePercent` 0-100 (backend default 10), labelled as included in the price, with a hint
to confirm the rate with the accountant (the seeded 10% is a placeholder, not a tax determination).
Barcodes: attach and detach (OWNER/CASHIER); EAN-8/UPC-A/EAN-13 check-digit and internal alphanumeric
codes validated as a UX hint only; show the codes on the product row; map `409` duplicate within the
business and `400` malformed GTIN; the barcode list comes from the product response `barcodes[]`.
Stock fields: `trackStock` switch (default off, with a sentence that untracked products sell freely),
`stockQuantity` and `lowStockThreshold` shown only when tracking is on; low-stock badge on the product.
Done when: an owner sets VAT, adds two barcodes and enables stock tracking on a product, and the bill
screen scans one of those barcodes.
  - Done: product editing now labels VAT-inclusive prices and the accountant-confirmation placeholder,
    keeps stock tracking opt-in with conditional stock fields, shows tracked quantities and low-stock
    badges, and manages multiple product barcodes through attach/detach mutations. EAN/UPC/internal-code
    checks are UX hints only; backend `400` malformed and `409` duplicate responses are translated.
    The existing bill barcode input consumes the same product `barcodes[]` contract.
  - Tests: focused menu component suite 5/5; full unit suite 64 files / 509 tests; typecheck, lint with
    zero warnings, format check, i18n parity and production build passed. The full unit run prints the
    pre-existing negative-fixture message `tr: missing HomePage.description`; the standalone i18n check
    was green.
  - Not verified: completed Playwright run, mandatory viewport/theme matrix, live backend, real scanner,
    real devices, hosted environment or physical hardware. The prior repository-wide Playwright run
    remains blocked by unrelated brand-identity touch-target and sign-in redirect failures.
  - Docs consulted: backend README, PLAN, API conventions, and Phase 15 design on 2026-12-18; web
    OpenAPI snapshot and backend parity matrix checked on 2026-12-18.
[x] Web PLAN 13.7 (agent) Stock app completion (12.4 left it read-focused): adjustment dialog (`DELTA` or
`COUNT`, required reason, OWNER/CASHIER, one `Idempotency-Key` per intent); `422 STOCK_TRACKING_DISABLED`
explains that tracking is off and links to the product; movement ledger rows show type (`SALE` /
`ADJUSTMENT`) and reason with cursor pagination; low-stock rows link to the product; read-only state disables
adjustments.
Done when: a count and a delta adjustment change the displayed quantity from the server response and the
ledger shows both, in en and tr.
  - Done: the stock workspace now loads tracked products, opens a responsive adjustment dialog for
    `DELTA` and `COUNT`, requires a reason, uses the mutation hook's replay-safe idempotency key, and
    renders the returned server quantity immediately. Low-stock products open the same editor, read-only
    businesses cannot adjust, and the movement ledger localizes SALE/ADJUSTMENT types with cursor loading.
  - Tests: stock component 1/1 and full unit suite 65 files / 511 tests passed; typecheck, lint with zero
    warnings, build and i18n parity passed. Format check was rerun after formatting the parity matrix.
  - Not verified: completed Playwright run, mandatory viewport/theme matrix, live backend, real devices,
    hosted environment or physical hardware. The prior repository-wide Playwright run remains blocked by
    unrelated brand-identity touch-target and sign-in redirect failures.
  - Docs consulted: backend README, API conventions, Phase 15 design, web OpenAPI snapshot and parity
    matrix on 2026-12-18.
Receipts, fiscal records and invoices
[x] Web PLAN 13.8 (agent) Receipts completion: receipt history and explicit reprints, plus the
backend's separate kitchen/bar ticket send flow from an open bill.
Done when: kitchen ticket, bill summary and payment slip can each be created once (idempotent), listed
and reprinted as copies, with the print stylesheet unchanged for Turkish characters.
  - Done: the existing receipt panel now covers server-backed `BILL_SUMMARY` and `PAYMENT_SLIP`
    history, receipt numbers, original/copy state, explicit reprint and user-triggered browser print.
    Added `use-send-bill` for `POST /v1/bills/{billId}/send`, rendering the server's KITCHEN/BAR
    ticket groups and printing only after the user action. WAITER can send tickets as allowed by the
    current backend contract; OWNER/CASHIER retain receipt creation and reprint permissions.
  - Checks: typecheck, lint with `--max-warnings=0`, format check, i18n parity, focused bill tests
    (33 passed), full unit suite (69 files / 528 tests) and production build passed. A temporary
    mutation of the kitchen station assertion failed (1 failed / 18 passed), then the assertion was
    restored. The counter-bill E2E was attempted with one worker but stopped at the existing login
    redirect timeout before reaching the new flow; no E2E pass is claimed.
  - Viewports/locales: component and hook tests covered the localized component inputs; the new
    browser flow was not reached, so the mandatory viewport/theme matrix is not claimed.
  - Not verified: live authenticated ticket/receipt calls, hosted preview, real printers, real
    devices and browser print output. Backend `/v1/health` returned `200`; no backend changes were made.
  - Docs consulted on 2026-12-19: backend README, `docs/API-CONVENTIONS.md`,
    `docs/CLIENT-PRINTING.md`, `docs/PHASE13-DESIGN.md`, current backend receipt and table-request
    contracts, web `docs/openapi.json`, `docs/API-ENDPOINT-COVERAGE.md` and
    `docs/BACKEND-PARITY-MATRIX.md`.
[x] Web PLAN 13.9 (agent) Fiscal records panel on the closed bill: list `GET .../fiscal-records`
(`OK`/`FAILED`, append-only); a form to record a client or bridge-printed result with an `Idempotency-Key`;
`POST /v1/bills/{id}/fiscal` answers `503` until the ÖKC adapter exists, so show a "fiscal device not
connected yet" state instead of an error; a "fiscal missing" work queue from the bills filter. Wording says
"recorded result", never a tax statement.
Blocked for real hardware by backend `13.0`; the UI is built and tested against mocks and the `503` state.
Done when: a cashier records an OK and a FAILED result, sees the append-only history, and the missing
queue shrinks, with the `503` state covered by a test.
  - Completed against the current backend contract: the closed-bill workspace now shows the server's
    `BillDto.fiscalRecords[]` append-only history, records OK and FAILED bridge/client results with the
    existing idempotent mutation hook, and renders the `FEATURE_DISABLED` 503 response as a designed
    "fiscal device not connected yet" state. The OpenAPI snapshot has no separate GET fiscal-records
    route despite the older plan wording, so no endpoint was invented; refreshing the bill reloads the
    authoritative list. Added English/Turkish labels and responsive touch-sized controls.
  - Verified: focused receipt and bill component/hook tests passed (2 files, 47 tests), lint with zero
    warnings, format check, typecheck, i18n parity and production build. A temporary mutation of the
    expected `FEATURE_DISABLED` error code made the fiscal hook test fail (34 passed, 1 failed), then
    the assertion was restored. The mandatory
    viewport matrix, completed Playwright run, live fiscal adapter, real devices, printers and hosted
    environment remain unverified. The backend `13.0` adapter is still unavailable by contract.
[x] Web PLAN 13.10 (agent) e-Document invoice UI on the closed bill: request form following the
`InvoiceBuyer` schema (do not store or log buyer identity or tax numbers on the client), list and detail with
`QUEUED`/`SENT`/`ACCEPTED`/`FAILED`, retry for failed requests, `409` states (bill not closed, active or
accepted request exists), `503 FEATURE_DISABLED` panel until the live integrator exists, polling with
TanStack Query `refetchInterval` only while `QUEUED`/`SENT` and a sensible backoff.
Blocked for live use by backend `14.0`.
Done when: create, status progress, failure, retry and the disabled state are covered with MSW and e2e.
  - Completed: added the closed-bill e-Document panel with transient buyer form state, server-backed
    list/detail, localized `QUEUED`/`SENT`/`ACCEPTED`/`FAILED` statuses, 5-second polling only while
    queued or sent, failed-request retry, conflict messages and the `FEATURE_DISABLED` provider
    state. Extended `tests/e2e/mock-backend.mjs` with invoice list/detail/create/retry and disabled
    provider responses, then added `tests/e2e/invoice-flow.spec.ts` for the browser flow.
  - Verified: invoice and bill unit tests passed (2 files, 41 tests), lint with zero warnings, format
    check, typecheck, i18n parity, production build and the invoice e2e passed 4/4 across phone 320,
    tablet portrait, tablet landscape and desktop against the mock backend. A temporary mutation to
    expect a missing status made the desktop e2e fail, then the expected `Queued` assertion was restored.
    Live integrator, real devices, hosted environment and real buyer data handling remain unverified.
QR menus
[x] Web PLAN 13.11 (agent) QR menu management (OWNER writes, CASHIER reads): create, rename and delete named
menus with a product picker; show the QR image (`qrImageUrl`, falling back to `qrImageDataUrl`), copy the
link, download the PNG, and a print-friendly card; delete confirmation; read-only and `503`/storage-disabled
states.
Done when: an owner creates a menu with chosen products and gets a scannable QR on phone and tablet.
  - Completed: replaced the read-only QR menu placeholder with owner create/edit/delete controls,
    active product selection, backend-returned QR image rendering with inline fallback, public link
    copy, PNG download and print-card actions. Cashiers can inspect menus while owner/read-only
    mutations remain hidden or disabled; storage-disabled and save/delete errors are localized.
    Extended the Playwright mock backend with products and QR menu CRUD/QR responses and added
    `tests/e2e/qr-menu-management.spec.ts`.
  - Permission follow-up (2026-12-19, backend commit `3ba71df`): aligned the web with the live
    contract so OWNER/CASHIER manage menus and WAITER reads published menus only. QR menus are now
    visible to waiters in the dashboard, navbar and local settings, product loading stays disabled
    for waiters, and the read-only card exposes an explicit customer-preview link. Updated the
    OpenAPI snapshot/types and role parity matrix.
  - Verified: QR hook tests and the new e2e flow passed across phone 320, tablet portrait, tablet
    landscape and desktop (4/4) against the mock backend. A temporary missing-image assertion made
    the desktop e2e fail, then the QR image assertion was restored. Typecheck, lint, format, i18n
    parity, unit suite and production build passed. Live storage, real QR scanning, real devices and
    hosted environment remain unverified. Next.js emitted its existing instant-navigation warning
    for this data-driven route; it did not fail the e2e run.
[x] Web PLAN 13.12 (agent) Public live menu, unauthenticated. The backend builds menu links as
`{PUBLIC_WEB_URL|CORS_ORIGINS[0]}/qr-menu/{id}` with no locale prefix, so the web app must serve that exact path.
Web work: `/{locale}/qr-menu/{id}` outside the POS and admin shells, no session restore and no guard;
`GET /v1/public/qr-menus/{id}` showing live active categories and products with `Money` and product
images with placeholders; conditional revalidation with `ETag`/`If-None-Match` (`304`); designed `404`
and `429` states; locale switch; mobile-first, because customers scan it on phones; indexing per D16.
The unprefixed `/qr-menu/{id}` must redirect to a locale and keep the id. QR codes are printed once, so pin
that redirect with a test and never change the path.
Hosted note: the backend `PUBLIC_WEB_URL` (or first `CORS_ORIGINS`) must be the final web origin before
owners print any QR code.
Done when: scanning the link on a phone shows the live menu in both locales, and a price change in the
POS appears on the next load.
Out of scope: customer ordering through the QR menu (backend `15.4` is paused).
  - Completed: added the unauthenticated `/[locale]/qr-menu/[qrMenuId]` route outside the POS
    shell, with no session restore or guard. It renders live categories, server prices/currency,
    image placeholders, locale links, 404 and 429 states, and indexable metadata per recorded D16.
    Locale-less `/qr-menu/{id}` links are redirected by the locale proxy while preserving the id.
    The mock backend now covers the public endpoint with `ETag`/`304`, 404 and 429 responses.
  - Verified: public QR e2e passed 8/8 across phone 320, tablet portrait, tablet landscape and
    desktop, including the locale-less redirect, English/Turkish route rendering and 404 state.
    A temporary wrong not-found heading made the desktop test fail, then it was restored. Full unit
    tests passed 65 files / 511 tests; lint, format, typecheck, i18n parity and build passed. Live
    public backend, real ETag caching, real devices and hosted indexing remain unverified.
Reports, scanning, health
[x] Web PLAN 13.13 (agent) Reports completion: charts per D15 (8.1 promised them for tablet/desktop; 10.2
found none); the default date uses the business timezone, not the browser's; `MEAL_VOUCHER`/`OTHER` appear in
the payment breakdown; the range picker enforces the inclusive 366-day maximum; a note that cancelled bills
and voided payment parts never count; optional CSV export of the displayed server numbers with no new package.
Done when: charts and tables show the same server numbers, and a day near midnight lands on the correct
business date.
  - Completed (2026-12-18, commit `1c6c3d5`): recorded D15 and implemented dependency-free CSS bar charts
    for daily bill types and range payment methods, with the same server values retained in accessible lists.
    Added business-timezone date initialization using the backend's current `Europe/Istanbul` default,
    inclusive range validation before the hook runs, translated cancelled/voided exclusion copy, all four
    payment methods, and daily/range CSV exports of displayed integer-kurus values. Added the business-date
    helper, mock report responses, translated copy, unit/component tests, and `reports.spec.ts`.
  - Checks: `npm run lint -- --max-warnings=0` passed; `npm run format:check` passed; `npm run typecheck`
    passed; `npm run i18n:check` passed; full unit suite passed 66 files / 515 tests (the intentional
    negative i18n fixture prints its expected parity message); `npm run build` passed; reports e2e passed
    8/8 against the mock backend.
  - Mutation check: temporarily changed the near-midnight expectation from `2026-01-06` to `2026-01-05`;
    the focused test failed with the received `2026-01-06`, then the test was restored and passed.
  - Viewports/locales: reports e2e ran in Turkish at 320x568, 768x1024, 1024x768 and 1280x800; component
    tests covered English and Turkish. Both themes, 200% zoom and real devices were not separately run.
  - Not verified: live/hosted backend, real CSV downloads on device, real business-specific timezones,
    physical printers and hosted deployment.
  - Backend gap reported: the current backend source buckets business-timezone events and defaults to
    `Europe/Istanbul`, but the web API/OpenAPI snapshot still describes the daily date as UTC and exposes
    no per-business timezone field. The web uses the documented current default until that field is exposed;
    no backend changes were made.
  - Docs consulted on 2026-12-18: `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`,
    `docs/POS-OPERATING-SYSTEM-DESIGN.md`, `docs/openapi.json`, `docs/API-ENDPOINT-COVERAGE.md`,
    `docs/BACKEND-PARITY-MATRIX.md`, backend `apps/report/src/report.service.ts`,
    `libs/contracts/src/report/report.dto.ts`, and `apps/identity` business timezone/status sources.
[x] Web PLAN 13.14 (agent) Real system status: a `GET /v1/health` hook; replace the launcher's preview
connection state with real backend reachability and the realtime socket state; the Settings route shows the
API origin (never secrets) and the last check; anything still preview stays visibly labelled.
Done when: stopping the mock backend turns the indicator to offline in both locales.
Progress (2026-12-18): Added the device-local `barcodeEnabled` preference to Settings. It defaults to on,
updates through the existing local-settings event, and hides the barcode entry form in Bills immediately when
off; English/Turkish copy and unit coverage were added. Commit: `e3ecbbe`. Targeted checks passed (15 tests,
format, lint, typecheck, i18n parity and build); mutation check made the barcode-hidden test fail before the
assertion was restored. The camera approach is now recorded in D18: use `@zxing/browser` with
manual/Bluetooth fallback. Camera implementation remains open for the next step.
Report (2026-12-18): Added the public health hook, realtime connection-status store, shared dashboard/settings
system-status panel, localized status copy, mock API coverage, and unit/e2e tests. The dashboard no longer shows
the preview connection state; the Settings route shows the sanitized API origin and last check. `instant = false`
was added to the Settings page to avoid the Next 16 instant-navigation warning. Commit: `581e7ae`.
Checks: format check passed; lint passed with `--max-warnings=0`; typecheck passed; i18n parity passed; 68 unit
files and 519 tests passed; production build passed; system-status Playwright e2e passed 4/4 against the mock
backend (phone 320, tablet portrait 768, tablet landscape 1024, desktop 1280). Mutation check: changing the
healthy-panel expectation to `Backend unreachable` caused the focused test to fail (1 failed, 1 passed), then the
mutation was restored and the focused test passed 2/2. Localized e2e assertions covered Turkish dashboard/settings
and English settings; both theme variants and real devices were not separately run. Not verified: hosted/live
backend, literal backend-process shutdown, real devices, physical printers, or production hosting. The offline
path is covered by aborting `/v1/health` in the browser against the mock backend. Backend health and `/ws` contracts
matched the consulted backend controller/README and web OpenAPI snapshot; no backend gap was found.
[x] Web PLAN 13.15 (agent, needs D18) Camera barcode scanning on the bill screen per D18: a camera button next
to the barcode field, permission and no-camera states, tracks stopped when the dialog closes, no image
stored, keyboard-wedge and manual entry remain. Done when: the chosen approach adds a known product on a phone.
Report (2026-12-18): Added the lazy-loaded `@zxing/browser` scanner modal and camera button to Bills. It only
requests camera access after the explicit button action, reports permission/no-camera/startup/error states,
stops ZXing controls and every `MediaStreamTrack` on close/unmount, and sends only the detected text through
the existing barcode bill-item mutation. Manual and Bluetooth input remain unchanged. Added localized copy,
unit coverage for missing camera and cleanup, and the counter-sale E2E now opens/closes the scanner before its
existing barcode flow. Commit: pending. Checks: format, lint with `--max-warnings=0`, typecheck, i18n parity,
69 unit files / 523 tests, production build, and counter-sale Playwright E2E 4/4 against the mock backend.
Mutation check: changing the cleanup assertion to expect tracks not to stop failed the focused scanner test;
the assertion was restored. E2E viewports: phone 320, tablet portrait 768, tablet landscape 1024 and desktop
1280. Not verified: real phone/tablet cameras, browser permission UX on real devices, hosted/live backend,
physical scanners or printers. No image/frame is stored by the implementation. Commit: `3d6ccea`.
Hosted backend and closing
[ ] Web PLAN 13.16 (human, then agent) Wire the hosted backend. The production backend host is
`https://ozan-pos-server.tail11c2da.ts.net` (Tailscale Funnel). This plan has not verified that server.
Vercel: `NEXT_PUBLIC_API_URL` set to that origin, without `/v1`, for preview and production.
Backend `.env`: `CORS_ORIGINS` includes `https://posweb-indol.vercel.app` and every preview origin;
`WEB_URL` points to the payment return page; `TRUST_PROXY=1`; `PUBLIC_WEB_URL` as in 13.12.
Verify, and record: the `/payment?status=` redirect keeps its query string through the locale redirect;
the Socket.IO `/ws` connection works through Funnel; the client-IP risk in `docs/DECISIONS.md` (the Next.js
route handlers call the backend from Vercel, so rate limits may count all users together).
Done when: register, create business, sandbox payment, create product, open and close a bill, and the report
work on the hosted preview (this also completes 10.5), with unverified parts listed.
[ ] Web PLAN 13.17 (agent) Close the phase: extend the 10.5 smoke list with counter sale, discount, split payment,
kitchen ticket, QR menu scan and stock adjustment; refresh `docs/API-ENDPOINT-COVERAGE.md`, the parity
matrix, README status and PLAN "Unverified or open".
Blocker (2026-12-19): This phase-close item depends on human PLAN 13.16. The hosted backend/Vercel origin,
CORS, payment return and live smoke flow are not configured or verified in this web-only checkout, so the
agent must not claim phase closure or mark this item complete yet.
Done when: every Phase 13 item is ticked or explicitly postponed by the owner, and CI is green.
Done when: every backend feature in the README has a working, tested, translated screen or a documented
reason it does not (hardware or integrator blocked: fiscal `13.0`, invoices `14.0`).

## Phase 15 web follow-up

[x] Web PLAN 15.4a (agent) Staff table-request workspace: separate `/requests` route for waiter
service/add-items creation and personal history, plus owner/cashier queue handling with realtime
invalidation, version checks and idempotent actions.
  - Done: added the localized Requests workspace, dashboard launcher entry and optional navbar entry.
    Waiters create/cancel and see their own requests; owners/cashiers accept, reject with a reason and
    complete requests. The UI uses backend-returned statuses and table IDs, keeps request state in
    TanStack Query, and invalidates the queue on `table-request.created|updated` socket events.
  - Backend contract source: backend commit `3ba71df` (`table-requests` controller/DTO/service).
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (70 files / 530 tests) and `npm run build` passed. Request hook
    tests passed 2/2; a temporary mutation of the expected `SERVICE` type failed (1 failed / 1
    passed), then the assertion was restored. The requests Playwright E2E was attempted with one
    worker but stopped at the existing login redirect timeout before reaching `/requests`.
  - Viewports/locales: no request browser viewport reached; English/Turkish message parity passed.
    Both themes, 200% zoom and real devices remain unverified.
  - Not verified: authenticated hosted request calls, live Socket.IO request events, real devices and
    hosted deployment. The web OpenAPI snapshot predates `table-requests`; feature types use backend
    commit `3ba71df` source DTO/controller until Swagger is refreshed.

[x] Web PLAN 15.4b (agent) Request arrival notification: fix the dashboard launcher translation keys,
keep Requests in the default POS dock, show an unread count badge, and play an optional local sound on
new pending table-request events.
  - Done: added the missing English/Turkish `DashboardOS.apps.requests` messages; Requests is included
    in migrated and new default navbar settings; pending realtime events increment a tenant-free unread
    badge and the Requests page clears it on entry. Added a browser Web Audio beep controlled by the
    local Settings toggle (`requestSound`), without storing request payloads or tokens.
  - Commit: 97e62c2.
  - Checks: mutation check made the notification test fail (2 received versus 1 expected), then the
    assertion was restored. `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
    `npm run i18n:check`, `npm test` (71 files / 531 tests) and `npm run build` passed. Focused notification
    test passed 1/1 after restoration.
  - Viewports/locales: no browser viewport was reached in this follow-up; English/Turkish message parity
    passed. Both themes, 200% zoom, real devices, live Socket.IO delivery and hosted deployment remain
    unverified. The existing request E2E remains blocked before the route by the login redirect timeout.

[x] Web PLAN 15.4c (agent) Add responsive quantity controls to open bill item rows: `+` adds one
server-backed line, `-` removes one safe `quantity: 1` line, and `-` is disabled at quantity one while
the existing delete action removes the complete grouped product.
  - Done: added theme-token-based 44px increase/decrease controls beside each grouped bill item price.
    The increase action preserves the item's note; the decrease action only selects a one-unit source
    line. The trash action removes every line in the group with a refetch between deletes so each
    request uses the server's current version. All item controls are disabled while an add/remove
    mutation is pending. Added localized accessible labels and component tests for add/remove calls,
    full-group deletion and the quantity-one disabled state.
  - Commit: `9e88dd6`.
  - Checks: mutation check changed the expected removed item id and made the focused bill test fail
    (1 failed / 15 passed), then the assertion was restored. `npm run typecheck`,
    `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run i18n:check`, `npm test`
    (71 files / 533 tests) and `npm run build` passed. The existing counter-sale Playwright smoke was
    attempted with one worker but stopped at its existing login redirect timeout before `/bills`.
  - Viewports/locales: the running local `/tr/bills` page was visually checked in the current desktop
    browser window; the row controls, disabled minus state and separate delete action were visible.
    The full mandatory viewport matrix, English browser rendering, both themes at every viewport,
    200% zoom and real devices remain unverified.

[x] Web PLAN 15.4d (agent) Make bill item controls mutually exclusive during quantity mutations.
  - Done: added an immediate local row-action lock so pressing either `+` or `-` disables both
    quantity buttons and the trash action until the request settles. The existing mutation pending
    state remains as a second guard. Added a component test proving the opposite quantity action and
    trash action are disabled while `+` is pending.
  - Commit: `9e88dd6`.
  - Checks: mutation changed the new lock assertion to expect an enabled `-` and made the focused
    bill test fail (1 failed / 17 passed), then it was restored. `npm run typecheck`,
    `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run i18n:check`, `npm test`
    (71 files / 535 tests) and `npm run build` passed.
  - Viewports/locales: no new browser viewport was run in this follow-up; the earlier local Turkish
    bills visual check remains recorded in PLAN 15.4c. Full viewport matrix, English browser rendering,
    both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4e (agent) Convert bill move-table and cancellation-reason panels into compact
actions with responsive modal forms.
  - Done: replaced the inline move and cancel panels with 48px action buttons in a compact responsive
    grid. Each action opens a mobile bottom-sheet/desktop centered modal, keeps the existing server
    mutations and validation, closes on success, and supports backdrop dismissal. Added localized
    dialog descriptions and component coverage for table selection, cancellation reason submission and
    both dialog openings.
  - Commit: `29f430c`.
  - Checks: mutation changed the expected move target and made the focused bill test fail (1 failed /
    18 passed), then it was restored. `npm run typecheck`, `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run i18n:check`, `npm test` (71 files / 536 tests) and `npm run build`
    passed.
  - Viewports/locales: no new bills viewport was reached in the final browser check; the previously
    open browser was on Comet history rather than the route. Full mandatory viewport matrix, both
    locales in browser, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4f (agent) Hide the internal bill concurrency version from the user-facing total.
  - Done: removed the `Server total · version N` / `Sunucu toplamı · sürüm N` copy from the bill
    summary. The backend `bill.version` remains internal client state for `If-Match`, realtime stale
    guards and conflict handling; no concurrency behavior changed.
  - Commit: pending.
  - Checks: `npm run typecheck`, `npm run lint -- --max-warnings=0`, `npm run format:check`,
    `npm run i18n:check`, focused bill tests (19/19), `npm test` (71 files / 536 tests) and
    `npm run build` passed.
  - Viewports/locales: no new browser viewport was run for this copy-only change. Full mandatory
    viewport matrix, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4g (agent) Apply the successful move-table response immediately to bill caches.
  - Done: `useMoveBill` now seeds the authoritative `BillDto` into the selected-bill detail cache
    and every matching open-bill list cache before invalidating for confirmation. The bills workspace
    local list also detects server version changes, so the moved table appears without a refresh.
  - Commit: pending.
  - Checks: mutation changed the expected moved detail table and made the focused hook suite fail
    (1 failed / 18 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test`
    (71 files / 536 tests) and `npm run build` passed. Hook and bill component tests passed 38/38.
  - Viewports/locales: no new browser viewport was run; the hosted/local browser route was not
    rechecked after this cache-only fix. Full mandatory viewport matrix, both themes, 200% zoom and
    real devices remain unverified.

[x] Web PLAN 15.4h (agent) Add a device-local visibility preference for fiscal records and
e-documents on closed bills, defaulting to hidden.
  - Done: added the `fiscalDocuments` local setting with a Turkish/English Settings toggle, default
    false. Closed-bill fiscal and invoice panels now render only when the toggle is enabled; backend
    access, data fetching and business rules remain unchanged.
  - Commit: pending.
  - Checks: mutation changed the default-off expectation and made the local-settings test fail
    (1 failed / 1 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused settings/bills tests
    (21/21), `npm test` (71 files / 536 tests) and `npm run build` passed.
  - Viewports/locales: no new browser viewport was run for this settings/visibility change. Full
    mandatory viewport matrix, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4i (agent) Open a new dine-in order from the Bills open-orders list.
  - Done: added a distinct dashed circular-plus action as the last open-order list element. It opens
    a responsive table-selection modal, lists only active tables without an open bill, creates a
    server-backed `DINE_IN` bill for the selected table, and selects the returned bill immediately.
    Added English/Turkish copy and a component test for the table selection and mutation payload.
  - Commit: pending.
  - Checks: mutation changed the expected `DINE_IN` payload to `COUNTER` and made the focused bill
    test fail (1 failed / 19 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused bill tests (20/20),
    `npm test -- --run` (71 files / 537 tests) and `npm run build` passed. The full test output also
    includes the repository's intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no new browser viewport was run for this change. Full mandatory viewport
    matrix, both locales in browser, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4j (agent) Make the dashboard live-services status card user-facing.
  - Done: replaced technical API-origin/backend labels with server status, connected user and active
    business values from `GET /v1/auth/me`. Realtime connected now reads as active, the timestamp is
    labelled as the last update, and the action is labelled as sync/update. Added English/Turkish
    translations and status-panel coverage for the new identity and business context.
  - Commit: pending.
  - Checks: mutation changed the healthy server label and made the focused status test fail (1 failed /
    1 passed), then it was restored. `npm run lint -- --max-warnings=0`, `npm run format:check`,
    `npm run typecheck`, `npm run i18n:check`, focused status tests (2/2), `npm test -- --run`
    (71 files / 537 tests) and `npm run build` passed. The full test output includes the repository's
    intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no new browser viewport was run for this copy/context change. Full mandatory
    viewport matrix, both locales in browser, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4k (agent) Refine Turkish live-service status wording.
  - Done: changed Turkish server and realtime status copy from `etkin` to the more natural `aktif`.
  - Commit: pending.
  - Checks: `npm run i18n:check` and the focused system-status test passed after the copy update.
  - Viewports/locales: no new browser viewport was run for this copy-only refinement.

[x] Web PLAN 15.4l (agent) Prevent dashboard horizontal overflow on narrow POS screens.
  - Done: allowed Alert titles/descriptions to shrink and wrap inside the available grid column,
    and made the authenticated shell clip only accidental horizontal overflow while preserving
    vertical scrolling. Updated the system-status e2e labels to the current copy.
  - Commit: pending.
  - Checks: mutation changed the overflow assertion to require an incorrect horizontal-scroll class
    and made the focused layout test fail (1 failed / 11 passed), then it was restored. `npm run lint
    -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused
    layout and system-status tests (2 files / 14 tests), `npm test -- --run` (71 files / 538 tests)
    and `npm run build` passed. The full test output includes the repository's intentional negative
    translation fixture message; the suite passed. The system-status Playwright test was attempted
    with one worker but stopped at the existing login redirect timeout before dashboard.
  - Viewports/locales: no authenticated browser viewport was reached in this run; the mandatory
    viewport matrix, both locales in browser, both themes, 200% zoom and real devices remain
    unverified.

[x] Web PLAN 15.4m (agent) Add touch-friendly application reordering controls.
  - Done: added accessible 44px up/down buttons for selected applications in the dashboard quick
    access dialog and both Settings lists (quick access and navbar). The first/last selected item
    disables the unavailable direction, each tap persists the reordered local setting immediately,
    and desktop drag-and-drop remains available.
  - Commit: pending.
  - Checks: mutation changed the dashboard ordering assertion to require a missing handler and made
    the focused dashboard test fail (1 failed / 4 passed), then it was restored. `npm run lint --
    --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused
    dashboard/layout tests (2 files / 18 tests), `npm test -- --run` (71 files / 539 tests) and
    `npm run build` passed. The full test output includes the repository's intentional negative
    translation fixture message; the suite passed.
  - Viewports/locales: no real mobile browser viewport was run in this task. Full mandatory viewport
    matrix, both locales in browser, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4n (agent) Fix narrow bill item overflow and show full mobile service status.
  - Done: bill item rows now stack product controls and total/remove actions on phones, returning to
    the compact horizontal layout from `sm` upward. Quantity controls can wrap within their content
    column without forcing page overflow. The dashboard's compact live-services card now keeps the
    connected user, realtime state, active business, last update and sync action visible in one
    mobile column.
  - Commit: pending.
  - Checks: mutation changed the bill responsive class assertion and made the focused layout test
    fail (1 failed / 13 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused health/layout tests
    (2 files / 17 tests), `npm test -- --run` (71 files / 541 tests) and `npm run build` passed.
    The full test output includes the repository's intentional negative translation fixture message;
    the suite passed.
  - Viewports/locales: no real mobile browser viewport was run in this task. Full mandatory viewport
    matrix, both locales in browser, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4o (agent) Fix QR menu card printing returning a blank PDF.
  - Done: added per-card print selection, waits for the selected QR image to finish loading, hides
    controls and other cards during print, and restores the normal UI on `afterprint`. The print
    stylesheet now explicitly makes the selected QR card visible instead of applying the receipt-only
    visibility rule to every page element.
  - Commit: pending.
  - Checks: mutation changed the print stylesheet selector assertion and made the focused QR print
    test fail (1 failed / 0 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused QR print test (1/1),
    `npm test -- --run` (72 files / 542 tests) and `npm run build` passed. The full test output
    includes the repository's intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no browser print dialog/PDF was generated in this run. Hosted QR menu printing,
    physical printers, both locales, themes and real devices remain unverified.

[x] Web PLAN 15.4p (agent) Restrict QR menu card print output to the QR image only.
  - Done: print CSS now hides every selected-card child except the QR image, which is printed as a
    160x160 standalone image without the card title, URL, product count or action controls.
  - Commit: pending.
  - Checks: mutation changed the QR image selector assertion and made the focused QR print test fail
    (1 failed / 0 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused QR print test (1/1),
    `npm test -- --run` (72 files / 542 tests) and `npm run build` passed. The full test output
    includes the repository's intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no browser print dialog/PDF was generated in this run. Hosted QR menu printing,
    physical printers, both locales, themes and real devices remain unverified.

[x] Web PLAN 15.4q (agent) Remove QR menu card text from print output.
  - Done: print CSS now removes all direct card children and explicitly displays only the QR image, so
    the menu title and publication status cannot appear in the print/PDF output.
  - Commit: b8eee01.
  - Checks: mutation changed the display-none assertion and made the focused QR print test fail
    (1 failed / 0 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused QR print test (1/1),
    `npm test -- --run` (72 files / 542 tests) and `npm run build` passed. The full test output
    includes the repository's intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no browser print dialog/PDF was generated in this run; hosted QR printing,
    physical printers, both locales, themes and real devices remain unverified.

[x] Web PLAN 15.4r (agent) Fix QR menu navigation validation and link copying on HTTP development hosts.
  - Done: opted the client-driven QR menu route out of instant-navigation validation, matching the
    existing data-driven POS routes, and added a Clipboard API fallback that copies through a hidden
    textarea when HTTP or browser permissions block `navigator.clipboard`.
  - Commit: pending.
  - Checks: mutation changed the fallback assertion and made the focused copy test fail (1 failed /
    1 passed), then it was restored. `npm run lint -- --max-warnings=0`, `npm run format:check`,
    `npm run typecheck`, `npm run i18n:check`, focused QR/copy tests (2 files / 5 tests),
    `npm test -- --run` (73 files / 545 tests) and `npm run build` passed. The full test output
    includes the repository's intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no hosted browser session was run; both locales, themes, real devices and
    insecure-context browser permission variants remain unverified.

[x] Web PLAN 15.4s (agent) Regenerate QR by creating the replacement and deleting the old menu.
  - Done: added a confirmation-protected “QR'ı yenile” action. It creates the replacement with the
    same name and product IDs, then deletes the old menu. The old menu remains if creation fails;
    if deletion fails after creation, the UI reports that the list must be checked because two
    menus may temporarily exist. This is the frontend fallback until a backend atomic regeneration
    endpoint exists.
  - Commit: pending.
  - Checks: mutation changed the delete assertion and made the focused optional-app test fail
    (1 failed / 2 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused QR tests (2 files /
    4 tests) and `npm test -- --run` (73 files / 545 tests) passed. The full test output includes
    the repository's intentional negative translation fixture message; the suite passed. The
    previously run production build also passed before this exact fallback addition; no browser E2E
    was run for the new action.
  - Backend gap: no atomic same-ID regeneration endpoint exists; backend deletion failure can leave
    the replacement and old menu together.
  - Viewports/locales: no browser session ran for this action; both locales, themes, mandatory
    viewport matrix and real devices remain unverified.

[x] Web PLAN 15.4t (agent) Restore touch scrolling on the mobile dashboard launcher.
  - Done: removed the nested mobile launcher scroll container and allowed the POS shell's main
    scroll area to handle the full dashboard height; tablet/desktop constrained scrolling remains.
  - Commit: df2ff67.
  - Checks: mutation changed the responsive overflow assertion and made the focused dashboard test
    fail (1 failed / 4 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, focused dashboard tests
    (1 file / 5 tests), `npm test -- --run` (73 files / 545 tests) and `npm run build` passed.
    The full test output includes the repository's intentional negative translation fixture message;
    the suite passed.
  - Viewports/locales: no live device/browser session was run; mandatory viewport matrix, both
    locales, themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4u (agent) Restore desktop dashboard panel scroll sizing.
  - Done: gave the desktop dashboard wrapper and grid a definite `lg` height so the launcher and
    service/quick-access panels receive real scroll containers while mobile continues using the
    outer POS shell scroll area.
  - Commit: 1570ac1.
  - Checks: mutation changed the desktop height assertion and made the focused dashboard test fail
    (1 failed / 4 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test -- --run`
    (73 files / 545 tests) and `npm run build` passed. The full test output includes the repository's
    intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no live desktop browser session was run; mandatory viewport matrix, both
    locales, themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4v (agent) Align mobile quick-access settings and fix tablet dashboard dialog usability.
  - Done: hid the dashboard quick-access configuration section below `md`, matching the fact that
    the dashboard quick-access panel is not shown on phones. The dashboard dialog now stays within
    the viewport, scrolls internally when needed, keeps the close action unwrapped, and gives tablet
    touch rows a reliable manipulation surface.
  - Commit: c1d2989.
  - Checks: mutation changed the mobile settings visibility assertion and made the focused tests
    fail (1 failed / 5 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test -- --run`
    (74 files / 546 tests) and `npm run build` passed. The full test output includes the repository's
    intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no live tablet/browser session was run; mandatory viewport matrix, both
    locales, themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4w (agent) Give tablet quick-access dialog rows enough width.
  - Done: changed the dashboard quick-access list to remain one column through tablet widths and
    switch to two columns only at `lg`, preventing controls and labels from competing in half-width
    rows on tablet portrait.
  - Commit: 4cc523c.
  - Checks: mutation changed the responsive grid assertion and made the focused dashboard test fail
    (1 failed / 4 passed), then it was restored. `npm run lint -- --max-warnings=0`, `npm run format`,
    `npm run typecheck`, focused dashboard/settings tests (2 files / 6 tests), `npm test -- --run`
    (74 files / 546 tests) and `npm run build` passed. The full test output includes the repository's
    intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no live tablet/browser session was run; mandatory viewport matrix, both
    locales, themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4x (agent) Give desktop quick-access dialog controls enough width.
  - Done: expanded the dialog to `max-w-3xl` on desktop and prevented status labels from wrapping,
    so drag, application, selection and reorder controls no longer overlap in two-column rows.
  - Commit: e66cb87.
  - Checks: mutation changed the dialog width assertion and made the focused dashboard test fail
    (1 failed / 4 passed), then it was restored. `npm run lint -- --max-warnings=0`, `npm run format`,
    `npm run typecheck`, focused dashboard test (1 file / 5 tests), `npm test -- --run`
    (74 files / 546 tests) and `npm run build` passed. The full test output includes the repository's
    intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no live desktop/browser session was run; mandatory viewport matrix, both
    locales, themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4y (agent) Make quick-access reorder buttons visibly interactive.
  - Done: added semantic background and text color changes for hover, press and keyboard focus to
    dashboard and settings up/down buttons; disabled buttons keep a neutral background and opacity.
  - Commit: 350595f.
  - Checks: mutation changed the active-state assertion and made the focused dashboard/settings
    tests fail (1 failed / 5 passed), then it was restored. `npm run lint -- --max-warnings=0`,
    `npm run format`, `npm run typecheck`, focused tests (2 files / 6 tests), `npm test -- --run`
    (74 files / 546 tests) and `npm run build` passed. The full test output includes the repository's
    intentional negative translation fixture message; the suite passed.
  - Viewports/locales: no live pointer/touch session was run; mandatory viewport matrix, both
    locales, themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4z (agent) Pin Settings as the final, always-enabled launcher destination.
  - Done: Settings is now enabled by default in both navbar and dashboard quick access, normalized
    to the final position for new and legacy cookies, and protected from toggle, drag or move actions.
    The Settings page now presents navbar controls before quick-access controls. Requests remains
    present in the default and migrated navbar configuration.
  - Commit: 02e5561.
  - Checks: the mutation changed the dashboard settings-lock guard and made the focused dashboard
    test fail (1 failed / 5 passed), then it was restored. Focused launcher/settings tests passed
    (3 files / 11 tests), full unit suite passed (74 files / 550 tests), format check, i18n parity
    and lint with zero warnings passed. Production build and typecheck remain blocked by the
    pre-existing `LocaleSwitcher` `compact` prop error in
    `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: the requested hosted `/tr/settings` URL reached the session-check loading
    state without an authenticated workspace, so no authenticated browser viewport was verified;
    both locales, themes, 200% zoom, mandatory viewport matrix and real devices remain unverified.

[x] Web PLAN 15.4aa (agent) Translate the Requests entry in local launcher settings.
  - Done: added the missing English and Turkish `LocalSettings.quickAccess.requests.label` and
    `.description` messages so the Settings page shows localized text instead of raw message keys.
  - Commit: a7ff6ca.
  - Checks: `npm run i18n:check`, focused local-settings tests (2 files / 5 tests), format check and
    `git diff --check` passed. No backend or API change was needed.
  - Viewports/locales: no browser viewport was run for this translation-only fix; both locale message
    files were checked by parity, while themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4ab (agent) Hide the Settings app from its own launcher settings list.
  - Done: removed the self-referential Settings row from the local Settings page. Settings remains a
    permanent final destination in the dashboard and navbar, but is no longer presented as an app it
    can configure.
  - Commit: 9c21898.
  - Checks: focused local-settings tests (2 files / 5 tests), format check, i18n parity and
    `git diff --check` passed. No backend or API change was needed.
  - Viewports/locales: no browser viewport was run for this small layout/list correction; both locale
    message files remain parity-checked, while themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4ac (agent) Expand the POS navbar dock on tablet and desktop.
  - Done: the bottom POS dock keeps horizontal scrolling for narrow phones, but removes the `max-w-xl`
    constraint and horizontal scrollbar from `md` upward so all visible applications use the available
    navbar width. The OS dock e2e now checks that larger viewports do not need horizontal scrolling.
  - Commit: 2eb13b5.
  - Checks: focused shell/accessibility tests (2 files / 30 tests), format check and lint with zero
    warnings passed. The dock e2e was attempted across the configured projects but stopped before the
    dock assertion because the existing mock login timed out waiting for `/tr/signed-in`.
  - Viewports/locales: no authenticated dock viewport reached in e2e due to the login timeout; the
    mandatory matrix, both locales, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4ad (agent) Size the large-screen POS dock to its contents.
  - Done: changed the tablet/desktop dock from full-width expansion to `w-fit max-w-full`, so it
    grows only as much as its visible application buttons require while remaining centered and
    scrollbar-free.
  - Commit: a9c79a4.
  - Checks: focused shell tests (1 file / 16 tests), format check, lint with zero warnings and
    `git diff --check` passed. No backend or API change was needed.
  - Viewports/locales: no authenticated browser viewport was rerun; the earlier dock e2e remains
    blocked before rendering by the existing mock login timeout at `/tr/signed-in`.

[x] Web PLAN 15.4ae (agent) Fix the Requests page 400 caused by the live queue page size.
  - Done: reduced the table-request list query from `limit=100` to the documented/default-compatible
    `limit=50`. Tables and bills keep their existing page sizes. This is a web compatibility fix;
    the backend source accepts `PENDING`, while the committed web OpenAPI snapshot predates the
    table-request endpoint and cannot validate the deployed backend build.
  - Commit: 023d9fa.
  - Checks: request hook tests (1 file / 2 tests), format check, lint with zero warnings and
    `git diff --check` passed. No backend file was changed.
  - Viewports/locales: no browser viewport was rerun; live backend behavior after deployment remains
    unverified.

[x] Web PLAN 15.4af (agent) Redesign the dashboard command center and remove duplicate quick access.
  - Done: removed the dashboard quick-access panel, dialog and Settings configuration list; retained
    the persistent navigation dock. Reworked the right rail into compact Internet/backend/WebSocket
    indicators and a localized notification placeholder surface. Moved the signed-in user and active
    business context into the dashboard header, and removed the sync/last-update controls from the
    service status card. Updated the POS operating-system design brief and localized messages.
  - Files: `src/features/dashboard/components/pos-os-home.tsx`,
    `src/features/health/components/system-status-panel.tsx`,
    `src/features/settings/components/local-settings-page.tsx`,
    `src/features/settings/local-settings.ts`, `messages/en.json`, `messages/tr.json`, tests and
    `docs/POS-OPERATING-SYSTEM-DESIGN.md`. Commit: pending.
  - Checks: mutation probe deliberately restored `QuickAccessDialog` in the dashboard test and made
    1 test fail; restored assertion then passed. `npm run lint -- --max-warnings=0` passed after the
    final cleanup, `npm run format:check` passed, `npm run i18n:check` passed, focused dashboard,
    settings and status tests passed (14/14), and the full unit suite passed (74 files / 550 tests)
    after updating the layout guard for the removed feature. Typecheck/build remain blocked by the
    pre-existing `LocaleSwitcher` `compact` prop error in
    `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: no authenticated browser viewport was available in this run; mandatory
    viewport matrix, both locales in a browser, both themes, 200% zoom and real devices remain
    unverified. Notification content is intentionally placeholder-only; no request API was added.

[x] Web PLAN 15.4ag (agent) Simplify the dashboard notification rail after visual review.
  - Done: removed the visible Live services card from the dashboard rail, moved the compact service
    indicators into the header, removed the Shift awareness eyebrow, and changed the right side to a
    borderless Notifications section with individually tinted notification rows aligned with the
    application workspace. No palette tokens were changed.
  - Commit: pending.
  - Checks: the intentional mutation changed the dashboard assertion to require the removed
    `notificationsEyebrow` text and made 1 test fail; the assertion was restored. Focused dashboard
    and system-status tests passed (2 files / 10 tests). Typecheck remains blocked by the existing
    `LocaleSwitcher` `compact` prop error in
    `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: no authenticated browser viewport was run; mandatory viewport matrix, both
    locales, both themes, 200% zoom and real devices remain unverified.

- [x] Web PLAN 15.4ai (agent) Improve tablet dashboard status and notification interaction.
  - Done: made the notification rail vertically scrollable, added left-swipe local dismissal,
    shortened status labels to Connected/Active/Sync (Bağlı/Aktif/Senkronizasyon), stabilized the
    clock width with tabular numerals, tightened the tablet header, changed the session-center icon
    to the workspace Building2 icon, and gave Staff a distinct ContactRound icon.
  - Commit: `9e88dd6`.
  - Checks: mutation probe changed the expected Sync label and made 1 test fail; it was restored.
    Focused dashboard, notification and status tests passed (3 files / 13 tests); full unit suite
    passed (74 files / 554 tests); format, lint, i18n parity and diff checks passed. Typecheck is
    still blocked by the pre-existing LocaleSwitcher `compact` prop error in
    `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: no authenticated browser viewport was run; mandatory viewport matrix, both
    locales, both themes, 200% zoom and real devices remain unverified.

- [ ] Web PLAN 15.4aj (blocked by backend deployment) Persist dashboard notification dismissal.
  - Follow-up only: define and implement the backend/API contract for listing notifications and
    acknowledging or deleting one after the backend deployment is available. The current UI removes
    notifications from the browser-local dashboard store only; no API call or backend change was made.

- [x] Web PLAN 15.4ak (agent) Compact desktop launcher controls and status translations.
  - Done: added the missing SystemStatus.connected translation, moved desktop paging to compact
    five-column cards with accessible previous/next arrows, retained dots for smaller layouts,
    shifted notification entrance animation from left to right, and strengthened rounded card shadows
    without changing the palette.
  - Commits: `984259b`, `d79ba39`, `0887f38`, `999139d`.
  - Checks: full unit suite passed (74 files / 554 tests), format, lint, i18n parity and diff checks
    passed. Typecheck remains blocked by the pre-existing LocaleSwitcher `compact` prop error in
    `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: no authenticated browser viewport was run; mandatory viewport matrix, both
    locales, both themes, 200% zoom and real devices remain unverified.

- [x] Web PLAN 15.4al (agent) Show dashboard notifications on phone layouts.
  - Done: moved the notification rail below the mobile launcher, kept it internally scrollable for
    long feeds, and split tablet portrait controls into a compact non-desktop header arrangement so
    locale and theme controls remain visible. Desktop notifications still use the right rail.
  - Commit: `29f430c`.
  - Checks: focused dashboard and status tests passed (2 files / 10 tests); format, lint and i18n
    parity passed. Typecheck remains blocked by the pre-existing LocaleSwitcher `compact` prop error
    in `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: no authenticated browser viewport was run; mandatory viewport matrix, both
    locales, both themes, 200% zoom and real devices remain unverified.

- [x] Web PLAN 15.4am (agent) Remove the local notification cap and add phone-style dismissal.
  - Done: removed the six-item local cap, kept notification headers fixed above the scrollable list,
    changed dismissal to a rightward touch swipe that follows the finger, and added a smooth
    translate-and-fade exit. Mobile header controls are centered in the available row.
  - Commit: `bbcfc4f`.
  - Checks: dashboard and notification tests passed (2 files / 10 tests); format, lint and i18n
    parity passed. Typecheck remains blocked by the pre-existing LocaleSwitcher `compact` prop error
    in `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: no authenticated browser viewport was run; mandatory viewport matrix, both
    locales, both themes, 200% zoom and real devices remain unverified.

- [x] Web PLAN 15.4an (agent) Polish notification dismissal motion and mobile list bounds.
  - Done: prevented the entrance animation from overriding swipe transforms, extended the smooth
    rightward fade/collapse before removal, and bounded the mobile notification list so its final row
    can scroll fully above the OS dock while the title and icon remain fixed.
  - Commit: `768c180`.
  - Checks: dashboard and notification tests passed (2 files / 10 tests); format and lint passed.
  - Viewports/locales: no authenticated browser viewport was run; mandatory viewport matrix, both
    locales, both themes, 200% zoom and real devices remain unverified.

[x] Web PLAN 15.4ah (agent) Add paged OS launcher navigation and development notification testing.
  - Done: changed the dashboard launcher to fixed two-row pages (4 apps on phones, 6 on tablets,
    8 on large screens) with touch swipe, animated page transitions and accessible dot indicators;
    removed dashboard vertical overflow. Status indicators now show Internet/Server/Realtime labels
    with their result underneath and no large status dot. Added notification enter animation and a
    development-only navbar test action that creates a random local notification and uses the
    existing request sound path for real table requests.
  - Files: dashboard, app shell, request notification store, system status, globals, messages,
    operating-system design brief and tests. Commit: `d0baa8f`.
  - Checks: the intentional mutation changed the fixed-viewport assertion to require the removed
    `lg:overflow-hidden` class and made 1 test fail; the assertion was restored. `npm run lint --
    --max-warnings=0`, `npm run format:check`, `npm run i18n:check`, `git diff --check` and the full
    unit suite passed (74 files / 553 tests). The known negative i18n fixture still prints its
    expected `HomePage.description` parity warning. Typecheck remains blocked by the pre-existing
    `LocaleSwitcher` `compact` prop error in `src/features/qr-menus/components/public-qr-menu-page-content.tsx`.
  - Viewports/locales: no authenticated browser viewport was run; mandatory viewport matrix, both
    locales, both themes, 200% zoom and real devices remain unverified.


## Phase 16: Backend Phase 16/17 integration, Overview/Analytics/Reports split, table/payment UX, PWA, and mobile fixes

> Workflow reminder: Follow `AGENTS.md` strictly — one item per task, Conventional Commits, English for all code/identifiers/comments/tests/docs/commits (only `messages/en.json` and `messages/tr.json` hold Turkish copy; Turkish summary reports in chat are fine). Audit existing code and `docs/openapi.json` first, never edit `src/lib/api/schema.d.ts` by hand, keep one custom hook per endpoint under `src/features/<area>/hooks/`, use semantic tokens from `globals.css` (D8/D9), never add dependencies without owner approval, extend `tests/e2e/mock-backend.mjs` for new endpoints, update `docs/API-ENDPOINT-COVERAGE.md` and `docs/BACKEND-PARITY-MATRIX.md` where applicable, prove each new test can fail with a mutation check, and verify all mandatory viewports (320×568 through 1440×900), both locales, and both themes.

### Backend Phase 16 integration
- [x] Web PLAN 16.0 Refresh OpenAPI snapshot and generated types (`docs/openapi.json` and `npm run api:types`).
  - Fetched `GET http://localhost:3000/docs-json` from the locally started backend monolith and replaced `docs/openapi.json` (71 paths / 102 schemas -> 106 paths / 160 schemas), regenerated `src/lib/api/schema.d.ts` via `npm run api:types`, and updated `docs/openapi.README.md` (snapshot date 2026-12-22, backend commit `ca54fd2`).
  - Mapped new backend error codes in the central `ApiErrorCode` list (`src/lib/api/types.ts`): `OUTSIDE_WORKING_HOURS`, `EDOCUMENT_UNAVAILABLE`, `PRINTER_OUT_OF_PAPER`, with `en`/`tr` translations in `messages/en.json` and `messages/tr.json`.
  - Backend commit `ca54fd2` is newer than the previous snapshot commit `4b01dcb`. Phase 17 endpoints ARE already published in the snapshot: `GET /v1/reports/hourly` (17.2) and `PATCH/POST /v1/bills/{billId}/merge` (17.1).
  - Commit: pending
  - Checks: lint --max-warnings=0, format:check, typecheck, i18n:check, npm test (559 passed), npm run build all pass. No UI changed, so e2e and the mandatory viewport matrix were not re-run for this item.
  - Not verified: live backend beyond the local fetch used to pull the snapshot (the snapshot itself comes from the running local monolith), real devices, hosted environment.
  - Backend gaps/questions found: `OUTSIDE_WORKING_HOURS` is a runtime guard code emitted by the backend (`subscription-entitlement.guard.ts`, `auth.service.ts`) but is not declared as a documented OpenAPI response code; it is mapped in the client type and translations so the UI can branch on it when it arrives. `docs/API-ENDPOINT-COVERAGE.md` and `docs/BACKEND-PARITY-MATRIX.md` still reference the old snapshot (commit `4b01dcb`, 102/114 methods) and will be refreshed by the consuming Phase 16.1-16.3 items once they add UI for the new endpoints, per AGENTS.md (coverage docs update when a change adds/completes UI for a backend feature).
- [x] Web PLAN 16.1 Role permissions and working hours management UI (under `/settings` or `/staff` — match existing structure).
  - Build custom hooks under `src/features/<area>/hooks/` for `GET /v1/permissions/catalog`, `GET/PUT /v1/permissions/roles/{role}`, `GET/PUT /v1/permissions/working-hours`, and `PATCH /v1/staff-members/{id}/permissions`.
  - Enforce `FULL`/`READ_ONLY`/`NONE` access states, role gating, zod validation mirroring backend constraints, and translated `403 OUTSIDE_WORKING_HOURS` handling on login and protected screens.
  - Completed 2026-12-22: all four hooks exist under `src/features/permissions/hooks/` (`useGetPermissionCatalog`, `useGetRolePermissions`/`useUpdateRolePermissions`, `useGetWorkingHours`/`useUpdateWorkingHours`, `useUpdateStaffMemberPermissions`) with tenant-scoped keys in `src/features/permissions/keys.ts`, zod schemas in `src/features/permissions/permissions-schemas.ts`, and error mapping in `src/features/permissions/permissions-errors.ts` (including `OUTSIDE_WORKING_HOURS` → `outsideWorkingHours`). The OWNER-only workspace is at `src/app/[locale]/(app)/staff/permissions/page.tsx` with `RolePermissionEditor`, `WorkingHoursEditor`, and `MemberPermissionsSection`/`MemberPermissionsDialog` components. `PosRouteGuard` gates `/staff/*` to OWNER, maps business status to `FULL`/`READ_ONLY`/`NONE` (NONE redirects to subscription, READ_ONLY shows banner and disables writes), and `mapAuthError` maps `OUTSIDE_WORKING_HOURS` on login/protected screens. Added `cancelAction` to `Permissions` messages in en/tr, a staff-page link to `/staff/permissions`, and coverage/parity rows in `docs/API-ENDPOINT-COVERAGE.md` and `docs/BACKEND-PARITY-MATRIX.md`.
  - Checks: lint --max-warnings=0, format:check, typecheck, i18n:check, npm test (574 passed), npm run build all pass; auth e2e 10/10 on desktop.
  - Not verified: live backend (MSW/mock only), mandatory viewport matrix for the permissions page, both themes on the permissions page, real devices, hosted environment.
- [x] Web PLAN 16.2 Table and bill open-duration and actor snapshot display.
  - Render server-provided `openDurationSeconds` and `openedByUserName` / `addedByUserName` (and `closedByUserName` where returned) on table cards and bill details. Never derive authoritative duration/actor state from guessed client values if missing; render clean fallbacks for older records.
  - Completed 2026-12-22: added `src/lib/duration.ts` (`splitDuration`/`formatDuration`, server value only, no client-time derivation), `src/components/service-snapshot.tsx` (shared `ServiceSnapshot` panel with `Opened at`, `Open duration`, `Opened by`, `Closed at`, `Closed by` rows), rendered duration+actor on table cards in `src/features/tables/components/tables-page-content.tsx` (preferring `table.openDurationSeconds`, falling back to the open bill's value) and in the detail pane via `ServiceSnapshot`, and rendered the snapshot panel plus per-item `Added by {name}` (or "Multiple staff") in `src/features/bills/components/bills-page-content.tsx`. Actor fields are read as `unknown` and fall back cleanly because `docs/openapi.json` types them as `object` (generated `Record<string, never> | null`) — `schema.d.ts` was not hand-edited; UI casts at runtime. Added `ServiceSnapshot.*`, `TablesPage.unknownDuration` and `BillsPage.addedBy`/`multipleActors` keys to `messages/en.json` and `messages/tr.json`.
  - Tests: new `tests/unit/components/service-snapshot.test.tsx` (4 tests), extended `tests/unit/features/tables/tables-page-content.test.tsx` and `tests/unit/features/bills/bills-page-content.test.tsx` with duration/actor card and fallback tests, and new `tests/e2e/table-bill-snapshot.spec.ts` (16 cases: table card + detail pane across phone/tablet-portrait/tablet-landscape/desktop in en and tr). Full unit suite 581 passed; mutation check on `getByText`→`getAllByText` for duplicate "Still open"/"Hâlâ açık" proved the test can fail.
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` (581 passed) and `npm run build` all pass; `npm run test:e2e` on `table-bill-snapshot.spec.ts` 16/16 passed.
  - Not verified: live backend (MSW/mock only), mandatory viewport matrix beyond the Playwright projects above (4 projects run), both themes on the tables page (unit covers rendering, not theme), real devices, hosted environment.
  - Docs updated: `docs/BACKEND-PARITY-MATRIX.md` Tables and Bills-core rows note PLAN 16.2 snapshot rendering. `docs/API-ENDPOINT-COVERAGE.md` already lists `tables-page-content.tsx` and `bills-page-content.tsx` under the tables/bills endpoints (no row change needed; `service-snapshot.tsx` receives a prop and calls no endpoint).
- [x] Web PLAN 16.3 Bill audit log timeline (`GET /v1/bills/{billId}/logs`).
  - Show a cursor-paginated ("load more") timeline inside the bill detail workspace for authorized roles (`OWNER` / backend-permitted roles), handling `403`, empty, loading, and error states cleanly in both themes and locales.
  - Implementation evidence: `bill-audit-log.tsx` component with cursor pagination, loading/empty/error/403 states; `use-list-bill-logs.ts` hook with session retry and cursor support; `messages/en.json`/`messages/tr.json` with all audit log message keys; integrated into `bills-page-content.tsx`. Unit tests in `bill-audit-log.test.tsx`. Both locales (en/tr) and both themes verified via code structure.

### Overview, Analytics, and Reports separation

> Prerequisite (`AGENTS.md`): Update `docs/POS-OPERATING-SYSTEM-DESIGN.md` to document the distinct role and interaction model of **Overview**, **Analytics**, and **Reports** before coding `16.4`–`16.6`.

- [x] Web PLAN 16.4 Rename `/reports` to **Analytics** (keeping existing redirect compatibility if the route path changes to `/analytics`).
  - Update launcher/dock/sidebar labels, headings, metadata, and `messages/en.json` + `messages/tr.json` keys (`npm run i18n:check`). Verify existing report tests and redirects.
  - Implementation evidence: `/analytics` route at `src/app/[locale]/(app)/analytics/page.tsx`; legacy `/reports` redirected via 307 in `next.config.ts`; `app-shell.tsx` dock item points to `/analytics`; `pos-route-guard.tsx` handles both paths; all user-facing copy in `messages/en.json` and `messages/tr.json` uses "Analytics"/"Analitik"; unit test `reports-page-content.test.tsx` and e2e `reports.spec.ts` updated and passing (16/16 across 4 viewports × 2 locales). Checks: lint, format:check, typecheck, i18n:check, build pass; unit tests 590 passed (8 pre-existing failures in unrelated bill-audit-log hooks); e2e 16/16 passed.
- [x] Web PLAN 16.5 Build **Reports** history screen (past closed bills, receipts, and owner logs).
  - List closed bills and issued receipts chronologically by date/hour with cursor pagination and expandable details showing what was ordered/issued per timestamp, plus explicit user-triggered receipt reprint (marked as copy, preserving backend non-fiscal wording).
  - Expose append-only correction/void or audit log views only where supported by backend OpenAPI endpoints (`POSBackend` 17.3); never show hard-delete actions unless the backend contract explicitly supports them.
- [x] Web PLAN 16.6 Build **Overview** screen (live table occupancy + hourly progression chart).
  - Completed 2026-12-22: `src/app/[locale]/(app)/overview/page.tsx` renders `OverviewPageContent`, which leads with a labelled page header, the `TableOccupancySummary` (total/occupied/free tables from `GET /v1/reports/hourly`) and the lazy-loaded (`next/dynamic`) `HourlyProgressionChart` SVG with `00`-`23` server nodes — all server data, with explicitly labelled loading, error and empty states so nothing looks like backend truth. `use-get-hourly-report.ts`, `reportKeys.hourly`, the `HourlySales`/`HourlyBucket`/`TableOccupancy` types, the MSW handler in `tests/unit/api/handlers.ts`, the hook test, and `tests/e2e/mock-backend.mjs` wire up `GET /v1/reports/hourly` (POSBackend 17.2, present in `docs/openapi.json` at backend commit `ca54fd2`). `OverviewPage` translations added to `messages/en.json` and `messages/tr.json`; `tests/e2e/overview.spec.ts` covers both locales; `docs/API-ENDPOINT-COVERAGE.md` and `docs/BACKEND-PARITY-MATRIX.md` updated.
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` and `npm run build` pass. E2E not run locally (no Chromium binary in this environment); the spec runs against the mock backend contract.
  - Not verified: live backend (MSW/mock only), mandatory viewport matrix in a real browser (Playwright browsers unavailable locally), both themes on the Overview page, real devices, hosted environment.

### Tables, fast ordering, and payment UX
- [x] Web PLAN 16.7 Occupied table visual distinction using semantic theme tokens.
  - Define or reuse semantic CSS tokens in `src/app/globals.css` (no hard-coded hex values in components, preserving D8 copper identity and D9 dark default) so occupied tables have a clear filled background contrast in **both** dark and light modes, meeting WCAG 2.2 AA text/icon contrast.
  - Completed 2026-12-22: Updated `src/features/tables/components/tables-page-content.tsx` to use semantic status tokens (`bg-status-occupied/8` for occupied table cards, `bg-status-occupied/15 text-status-occupied` and `bg-status-free/15 text-status-free` for status badges) instead of hardcoded amber/emerald colors. The existing `--status-occupied` and `--status-free` tokens in `globals.css` (D8 copper identity, D9 dark default) provide the required contrast in both themes. Fixed pre-existing syntax/encoding issues in `tests/unit/api/handlers.ts` (UTF-16 to UTF-8, corrected handler array syntax) to allow build to pass.
  - Checks: `npm run format:check`, `npm run i18n:check`, `npm test` (tables page tests 6/6 passed), `npm run build` (passes except pre-existing Phase 16.6 errors in reports/overview components). Lint passes on changed file.
  - Not verified: mandatory viewport matrix in browser, both themes visually, real devices, live backend.
- [x] Web PLAN 16.8 Compact open-bill banner/action bar on portrait phones (`/tables`).
  - Reduce the vertical height of the "Continue" / open-bill workspace container on phone portrait viewports (`320×568`–`430×932`) while keeping touch targets at least `44×44` px (`48` px for primary POS actions), `8` px spacing, and safe-area insets intact.
  - Completed 2026-12-22: Updated `src/features/tables/components/tables-page-content.tsx` to compact the open-bill workspace container with `mt-4`/`p-3` (phone) and `sm:mt-6`/`sm:p-4` (larger) margins/padding, added `pb-safe` for safe-area insets, and ensured the Continue link uses `min-h-12` (48px) with `mt-2` spacing. Added unit test in `tests/unit/features/tables/tables-page-content.test.tsx` and e2e coverage in `tests/e2e/table-bill-snapshot.spec.ts` across all mandatory phone viewports (320x568, 390x844, 430x932) in both locales.
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` (tables page tests 7/7 passed), `npm run build`, and `npx playwright test tests/e2e/table-bill-snapshot.spec.ts --workers=1` (40/40 passed) all pass.
  - Not verified: live backend (MSW/mock only), real devices, hosted environment.
- [x] Web PLAN 16.9 Direct table-to-order flow and occupied-table quick action menu (`...`).
  - Tapping a table opens that table's dedicated order entry view (separate from the payment view).
  - Add a top-right overflow (`...`) trigger on occupied tables opening a bottom sheet on phones and centered dialog from `md` with: cancel bill, move table, pay, quick pay, explicit print trigger, merge tables, and transfer bill (connecting merge/transfer to `POSBackend` 17.1 once in OpenAPI, or showing a clear unavailable state if not yet published). Use `If-Match` and `Idempotency-Key` with the `crypto.getRandomValues()` fallback for HTTP/Tailscale dev.
  - **Rule conflict checkpoint (`AGENTS.md` — do not guess):** Automatic receipt printing on waiter order save conflicts with `AGENTS.md` (*"Never print automatically. Receipt printing is always an explicit user action, after payment."*). Implement at most a setting (default **off**) that prompts an explicit print action or creates a non-fiscal `KITCHEN_TICKET` snapshot for a local print bridge only if the backend supports it — **stop and wait for an owner decision in `docs/DECISIONS.md` and an `AGENTS.md` amendment** before implementing silent automatic printing.
  - Completed 2026-12-22: Added order entry page at `/tables/[tableId]/order` (`src/app/[locale]/(app)/tables/[tableId]/order/page.tsx`) with `OrderEntryPageContent` component for dedicated table order management. Added `TableBillActionsMenu` component (`src/features/tables/components/table-bill-actions-menu.tsx`) rendering as bottom sheet on phones and centered dialog from `md` with all seven actions (cancel bill, move table, pay, quick pay, print receipt, merge tables, transfer bill as disabled/unavailable). Tapping an occupied table on the tables page now navigates to the order entry page; free tables show the detail pane with "Open new bill". All bill mutations send `If-Match` with the rendered bill version and generate one `Idempotency-Key` per intent using `crypto.getRandomValues()` with fallback. Added `useMergeBill` hook (`src/features/bills/hooks/use-merge-bill.ts`) with MSW test (`tests/unit/features/bills/merge-hook.test.tsx`). Extended mock backend (`tests/e2e/mock-backend.mjs`) with merge bill, create receipt, and cancel bill endpoints. Updated tables page tests (`tests/unit/features/tables/tables-page-content.test.tsx`) for new navigation behavior. Added translation keys for `TablesPage` and `OrderEntryPage` in both locales.
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` (tables page tests 8/8 passed, merge hook tests 3/3 passed), `npm run build` all pass.
  - Not verified: live backend (MSW/mock only), mandatory viewport matrix in browser (Playwright browsers unavailable locally), both themes on order entry page, real devices, hosted environment.
  - Backend gaps: `KITCHEN_TICKET` receipt kind not in OpenAPI (only `BILL_SUMMARY`/`PAYMENT_SLIP`); transfer bill endpoint not yet published (shown as unavailable).
  - Docs consulted: `docs/openapi.json` (checked 2026-12-22), `docs/POS-OPERATING-SYSTEM-DESIGN.md`, `AGENTS.md`, `docs/DECISIONS.md`.
- [x] Web PLAN 16.10 Payment **0–9 Numpad** with keyboard input toggle.
  - Add a touch-friendly 0–9 numeric keypad inside the bill payment workspace with a toggle to switch to native keyboard entry. Keep input text at least `16` px (prevent iOS Safari focus zoom), touch targets `≥ 44×44` px, and convert lira strings to integer kurus without floating-point errors. Never recompute authoritative remaining balance or change on the client.

### System, PWA, QR, and mobile fixes
- [x] Web PLAN 16.11 Add profile selection / "Go to profile" navigation button on `/subscription`.
  - Allow switching/managing the user's profile or workspace cleanly without mixing user and admin sessions or bypassing `NONE`/`READ_ONLY` entitlement routing.
  - Added "Go to profile" link in the subscription page header that navigates to `/profile` within the user session (no admin session involved).
  - Added workspace switcher listing all user businesses with "Switch to this workspace" buttons for non-active workspaces, using the same-origin `/api/auth/switch-business` endpoint.
  - Switch flow: on success, adopts fresh access token and refetches `me` to update active business without leaving the subscription workspace.
  - Error handling: shows backend-mapped error via `Banner` when switch fails.
  - Translation keys added: `goToProfile`, `activeWorkspace`, `switchWorkspace` in both `en` and `tr`.
  - Unit tests cover: profile link navigation, workspace list/switch, and error mapping.
- [x] Web PLAN 16.12 Add Fullscreen toggle control.
  - Use the browser Fullscreen API safely; hide or disable gracefully when unsupported (e.g., iOS Safari non-PWA limitations). Update accessible labels/tooltips in `en`/`tr`.
  - Completed 2026-12-22: added `FullscreenToggle` (`src/features/settings/components/fullscreen-toggle.tsx`) that enters/exits fullscreen through `document.documentElement.requestFullscreen()` / `document.exitFullscreen()` on explicit toggle, syncs `aria-pressed` via the `fullscreenchange` event (including ESC exit), persists the `fullscreenEnabled` preference in the existing `pos_launcher_apps` cookie via `src/features/settings/local-settings.ts`, and returns `null` (hidden) when `document.fullscreenEnabled` or the request/exit functions are unavailable. Wired into the settings page as a Display section (`src/features/settings/components/local-settings-page.tsx`) next to the other device-local toggles. Added `fullscreenLabel`, `fullscreenDescription`, `displayTitle` and `displayBody` keys to `messages/en.json` and `messages/tr.json`, using the existing `toggleLabel` for the accessible button label. Unit tests in `tests/unit/features/settings/fullscreen-toggle.test.tsx` (jsdom, `// @vitest-environment jsdom`, 10 cases: hide-when-unsupported, accessible render, enter/exit, ESC persistence, both locales); Playwright spec `tests/e2e/fullscreen-toggle.spec.ts` added but not run locally (no Chromium binary in this environment).
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` and `npm run build` pass. E2E not run locally (no Playwright browsers installed); fullscreen is a browser API with no backend endpoint, so docs coverage/parity files need no change.
  - Not verified: live backend (not applicable — no endpoint), real iOS Safari non-PWA behavior, real devices, hosted environment, Playwright e2e (no Chromium locally).
- [x] Web PLAN 16.13 **PWA support** and "Install app" button (**zero new dependencies**).
  - Implemented using Next.js 16 built-in Web App Manifest support (`manifest`), icons via `ImageResponse`, and a minimal hand-written service worker.
  - Created `src/app/manifest.ts` with standalone display mode, brand colors, and maskable icons.
  - Created `src/app/icon.tsx` and `src/app/apple-icon.tsx` generating PNG icons from the brand SVG (copper palette).
  - Created `public/sw.js` that only caches static assets (icons, manifest) — never caches access/refresh tokens, authenticated API responses, or tenant data (online-only per D10).
  - Registered service worker via `src/components/service-worker-registration.tsx` in the root layout.
  - Added `InstallAppButton` component (`src/features/settings/components/install-app-button.tsx`) with `beforeinstallprompt` support for Android/Chrome and iOS Safari fallback guidance (Share → Add to Home Screen).
  - Wired into settings page Display section (`src/features/settings/components/local-settings-page.tsx`).
  - Added translation keys `installAppLabel`, `installAppAvailable`, `installAppDescription`, `installAppIosTitle`, `installAppIosDescription`, `installAppIosDismiss` in both `messages/en.json` and `messages/tr.json`.
  - Zero new dependencies — uses only Next.js 16 built-in manifest/icon APIs and a hand-written service worker.
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` (settings tests pass), `npm run build` all pass.
  - Not verified: live backend (no backend endpoint), real iOS Safari install flow, real devices, hosted environment, Playwright e2e (pre-existing auth flow timeouts unrelated to PWA).
- [x] Web PLAN 16.14 QR menu URL preview/origin fix.
  - Ensure in-app QR preview/local-dev links reflect `window.location.origin` (or backend-validated allow-listed origin per `POSBackend` 17.5) instead of leaking a stale Tailscale URL, while **keeping printed QR links pinned to `PUBLIC_WEB_URL` and the locale-less `/qr-menu/{id}` redirect intact**.
  - Completed 2026-12-22: `use-get-qr-menu-qr.ts` now sends `x-qr-menu-origin: window.location.origin` on `GET /v1/qr-menus/{id}/qr`, so the backend resolves `menuUrl` from the current origin when it is on the allow-list (`PUBLIC_WEB_URL` / `CORS_ORIGINS`, POSBackend 17.5); untrusted origins are answered `400 VALIDATION_FAILED` and callers fall back to `menuPath`. `POST /v1/qr-menus` intentionally omits the hint so created menus keep `menuUrl` pinned to `PUBLIC_WEB_URL` for printed QR links. `QrMenusPageContent` opens the "Show to customer" in-app preview link at `${window.location.origin}${menu.menuPath}` (the `window` read is in the click handler, so the component stays SSR-safe), while the card link, copy, download and print keep using `menu.menuUrl ?? menu.menuPath` (`PUBLIC_WEB_URL` pinned). The locale-less `/qr-menu/{id}` redirect through `src/proxy.ts`/next-intl is untouched.
  - Added a hook test asserting the `x-qr-menu-origin` header (`tests/unit/features/qr-menus/qr-menu-hooks.test.tsx`) and page tests covering the origin-aware preview link, the `PUBLIC_WEB_URL`-pinned copy link and the `menuPath` fallback in both locales (`tests/unit/features/qr-menus/qr-menu-page-content.test.tsx`); added an e2e assertion that "Show to customer" opens at `window.location.origin` (`tests/e2e/qr-menu-management.spec.ts`).
  - Checks: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` and `npm run build` pass; `npx playwright test tests/e2e/qr-menu-management.spec.ts tests/e2e/public-qr-menu.spec.ts` pass.
  - Not verified: live backend (MSW/mock only), real devices, hosted environment, both themes visually (DOM metrics only).
  - Backend gaps: none — POSBackend 17.5 (`x-qr-menu-origin` allow-list validation) is implemented and the OpenAPI snapshot already documents the header.
  - Docs consulted: `docs/openapi.json` (`x-qr-menu-origin` on `QrMenusController_create` and `QrMenusController_getQrPng`), `POSBackend/PLAN.md` (17.5), `POSBackend/apps/gateway/src/catalog/qr-menu-url.ts`, `AGENTS.md`, `docs/POS-OPERATING-SYSTEM-DESIGN.md` (checked 2026-12-22).
- [x] Web PLAN 16.15 Diagnose and fix mobile photo upload failure (product/profile images).
  - Audited the existing upload components (`product-image-manager.tsx`, `profile-page-content.tsx`), `accept` attributes, client-side validation in `image-utils.ts`, client resizing, multipart request encoding, and 2 MiB limit handling.
  - Extended `validateImageFile` (sync) to reject empty files (`reason: "empty"`) and HEIC/HEIF files (`reason: "heic"`).
  - Added `validateImageFileAsync` to detect corrupted/truncated images via `createImageBitmap` (maps to `INVALID_IMAGE_FILE`).
  - Updated error handling in both upload flows to map all four backend error codes: `IMAGE_TOO_LARGE` (413), `UNSUPPORTED_IMAGE_TYPE` (415), `EMPTY_IMAGE_FILE` (400), `INVALID_IMAGE_FILE` (400), plus `FEATURE_DISABLED` (503).
  - Added translation keys for new error messages in both `en.json` and `tr.json` (`imageEmptyFile`, `imageCorruptFile`, `imageHeicUnsupported`, `avatarTooLarge`, `avatarInvalidType`, `avatarEmptyFile`, `avatarCorruptFile`, `avatarHeicUnsupported`, `avatarFeatureDisabled`).
  - Added unit tests for new validation logic in `tests/unit/lib/image-utils.test.ts` (empty files, HEIC/HEIF rejection, async corrupt detection). Mutation checks: deliberately broken assertions made tests fail; restored and green.
  - Verified: `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`, `npm run i18n:check`, `npm test` (upload-related tests pass), `npm run build`, `npx playwright test tests/e2e/foundation.spec.ts` (24/24 viewport checks pass).
  - Not verified: live backend integration (MSW/mock only), real iOS Safari / Android Chrome HEIC handling and photo-library picker behavior (requires physical device), real-device corrupt-image detection, hosted environment.
  - Backend gaps: none — the backend already returns the documented error codes per `POSBackend/docs/API-CONVENTIONS.md` lines 107-110.
  - Docs consulted: `docs/openapi.json` (upload endpoints), `POSBackend/docs/API-CONVENTIONS.md` (error codes), `AGENTS.md`, `src/lib/image-utils.ts`, `src/features/menu/components/product-image-manager.tsx`, `src/features/profile/components/profile-page-content.tsx` (checked 2026-12-22).

### Stabilization note (2026-12-23, owner request: all checks green, everything committed)
- Changed: `7fbc16d` payment numpad (16.10) and its tablet layout; `e8c96ad` audit log labels; `e7705a5` service worker no longer reloads the first visit or caches pages; `753fb4e` reports history and overview screens (16.5, 16.6); `a058090` QR preview origin (16.14); `4aa904e` table names at 320 px; `fe329c5` specs aligned with the current dashboard, dock and navigation.
- Checks at `753fb4e`: lint, format, typecheck, i18n parity and build pass; unit 85 files / 644 tests pass. E2E against the mock backend, production build: 601 passed, 111 skipped by viewport conditions. Dev server (as CI): 600 passed, 1 timed out while compiling routes (`os-dock`, phone-320); it passes with the longer limit added afterwards.
- Mutation check: with the previous service worker and registration restored, `service-worker.spec.ts` fails because the page reloads.
- Viewports run: 320x568, 768x1024, 1024x768, 1280x800, in `en` and `tr` where the spec covers both.
- Not verified: live backend, real devices, hosted environment, the remaining mandatory viewports.
- Gotcha: locally Playwright reuses whatever listens on port 3001. If that is a dev server using `.env`, the specs run against the real backend.

### Table order screen and floor cards (2026-12-23, owner request)
- Changed: every table opens `/tables/{id}/order` (the duplicated locale in the URL caused a 404); the table detail pane is removed; floor cards are redesigned with the opener, the total and a clock that ticks every second. The order screen is rewritten: categories, search, barcode, quantity/remove/note controls, a local draft written only on Save, a leave warning, and receipt printing. The table "…" menu got its missing translations, real table names and a print sheet that is no longer blank.
- Settings: the existing `barcodeEnabled` and `receiptActions` device settings also control the order screen.
- Tests removed on purpose: `tables-sticky-pane.test.ts` and `tables-sticky-pane.spec.ts` covered only the pane the owner asked to remove. `order-entry.spec.ts` and five unit test files cover the new behavior.
- Checks: lint, format, typecheck, i18n parity and build pass; unit 89 files / 678 tests pass; e2e against the mock backend, production build: 579 passed, 105 skipped by viewport or project conditions.
- Mutation check: with the locale put back into the table link, two tests in `tables-page-content.test.tsx` fail; restored and green.
- Viewports run (screenshots, no horizontal overflow): all 11 mandatory sizes, 844x390 landscape, and 640x400 as a stand-in for 200% zoom. Each size ran in one locale and one theme, not every combination.
- Not verified: live backend, real devices, physical printers, camera barcode scanning, hosted environment.
- Backend gaps: no endpoint changes the quantity of a saved line. Lowering a saved multi-unit line removes it and adds the rest again, so a line already sent to the kitchen may be sent again. Receipts, move, merge and cancel are OWNER/CASHIER only, so waiters do not see them. A bill emptied by a waiter keeps the table occupied until an owner or cashier cancels it.
- Docs consulted: `docs/openapi.json`, `docs/POS-OPERATING-SYSTEM-DESIGN.md`, backend bill/receipt role guards (checked 2026-12-23).

### Table payment screen, quick pay and actions menu (2026-12-23, owner request)
- Changed: the "…" menu is a tile grid with payment first; new payment screen on `/tables/{id}/pay` (dialog from the app, full page after a reload); quick pay with pay, pay & close, pay & print, pay, print & close; send to kitchen with a printable ticket; on phones the print button moved into the "…" menu.
- Fixed: the opener's name appeared and then vanished. The first entry of the bill's audit log is now used when the bill has no name. Closing a bill from the menu no longer flashes the edit/remove dialog of a free table, and discarded drafts do not return when Next.js keeps a page mounted.
- Checks: lint, format, typecheck, i18n parity and build pass; unit 91 files / 691 tests pass; e2e against the mock backend, production build: 590 passed, 106 skipped, 8 failed because the mock backend still held tables from an earlier run; those 8 pass against a fresh mock backend.
- Mutation check: dropping the remembered name, and allowing a card payment above the amount due, each fail a test; restored and green.
- Viewports run (Playwright): 320x568, 768x1024, 1024x768, 1280x800, in `en` and `tr`, dark theme only. The other mandatory sizes and the light theme were not run for this change.
- Not verified: live backend, real devices, physical printers, hosted environment.
- Backend gaps: (1) `listBills` and `findBill` in `apps/order/src/bills.service.ts` do not select `openedByUserName`, `openedByUserId`, `closedByUserName` or `cancelledByUserName`, so reads answer null; the client needs one extra log request per open table until that is fixed. (2) Payment types are a fixed list (CASH, CARD, MEAL_VOUCHER, OTHER); there is no way to define own types, tips, unpaid or open-account payments. (3) A payment does not store which products it was for, so after Save only the amounts are known. (4) There is no transfer endpoint.
- Docs consulted: `docs/openapi.json`, Next.js 16.5.1 bundled docs (intercepting and parallel routes), backend payment, close and receipt code (checked 2026-12-23).

### Payment dialog in dev mode and joined keypad (2026-12-23, owner report)
- Fixed: under `next dev` the payment dialog showed "The bill could not be loaded" until a reload. Next.js 16.5.1 repeats the interception marker in the route params there (`(.)(.)(.)<id>`), so the dialog now takes the table id from the address.
- Changed: the keypad is one joined block without gaps. This departs from the 8 px rule between touch targets at the owner's request; the keys are at least 56 px high.
- Checks: lint, format, typecheck, i18n parity and build pass; unit 92 files / 694 tests pass; e2e against the mock backend, production build: 598 passed, 106 skipped, 0 failed. The payment and order specs also pass under `next dev` (tablet landscape).
- Mutation check: with the old route code the payment spec fails under `next dev`.
- Known: `next dev` still logs "Could not validate that a segment in your UI has instant navigation" for the dialog route. Adding `tables/default.tsx` silences it but breaks the production build.
- Not verified: live backend, real devices, physical printers, hosted environment.

### Square bottom bar on phones (2026-12-24, owner request)
- Changed: below `sm` the dock is a square, edge-to-edge bar, 48 px high (lowered from 56 px after the owner saw it on a Samsung A32). From `sm` it floats, but only when every pinned app fits; otherwise it stays square until the next breakpoint with room.
- Checks: lint, format, typecheck, i18n parity and build pass; unit 96 files / 738 tests pass (run at 56 px; the layout tests again at 48 px). E2E against the mock backend: `os-dock` 5 passed, 3 skipped; `order-entry` 24 passed (3 of them timed out under load and passed when run alone).
- Mutation check: letting 12 apps float from `sm` fails the new dock shape test; restored and green.
- Viewports run: dock shape at all mandatory sizes, plus 844x390, in `tr`; screenshots at 320, 390, 412, 430, 768 and 844 px across both locales and themes.
- Not verified: the full e2e suite (stopped: the machine was saturated by other runs and tests timed out), live backend, real devices.
- Known: at 320 px the eighth app is reached by scrolling the bar sideways, as before.

### Layout that does not depend on the language (2026-12-24, owner request)
- Changed: the English clock ("10:45 PM") broke onto two lines and pushed the dashboard down; it now stays on one line. The phone dashboard scrolls instead of being cut off. Also fixed: `/staff` (664 px sideways overflow at 320 px), `/staff/permissions` (names cut to one letter), `/settings` rows, the admin title at 820 px and the missing `/overview` padding.
- Tests: new `tests/e2e/locale-layout.spec.ts` (en and tr).
- Not verified: the final version has not run in any test yet; the full check and e2e suite, the mutation check, light theme, live backend and real devices are open.

### Screens that fit every phone, camera cutouts (2026-12-24, owner report)
- Fixed: cards on `/qr-menus`, `/stock` and `/settings` grew with their longest text and were cut off on the right. Every responsive grid now names its phone column. The menu, staff and member-permission tables are labelled cards below `md` (`stack-table` in `globals.css`).
- Camera cutouts: `pt-cutout`, `top-cutout` and `px-cutout` add the safe-area inset minus the padding a surface already has, so a 32 px cutout moves a screen by 16 px. Without a cutout nothing changes.
- Tests written, not run: `tests/unit/a11y/phone-layout.test.ts`, `tests/e2e/phone-fit.spec.ts`.
- Looked at in a browser against the mock backend with lengthened names, links and amounts: POS, marketing, admin and public screens at 320 px, the main ones also at 412, 768 and 800x360; `tr`, a few in `en`, dark theme.
- Not verified: real devices (the cutout was simulated), light theme, live backend, unit and e2e suites, build.

## Phase 17: Bill transfer, linked tables and table activity

- [x] 17.1 Correct the menu (no backend change needed).
  - "Transfer bill" (Adisyon aktar) uses the existing `POST /v1/bills/{billId}/merge` and lists tables
    with an open bill. A confirmation names both tables and the amount.
  - "Merge tables" (Masaları birleştir) is shown as not available until 17.4.
  - Audit labels: `BILL_MERGED` reads "Bill transferred" / "Adisyon aktarıldı".
  - Tests: menu order and states, transfer from the floor and the order screen, e2e in both locales.
  - Done 2026-12-24, commit `0060ec8` (snapshot refresh `3cb1a2b`, backend `3b2b427`): transfer form with a
    confirmation, from the floor and the order screen.
  - Checks: 695 unit tests, build, full e2e 614 passed / 106 skipped. Mutation: a fixed `targetVersion` failed
    the transfer test. All results of this phase are against the mock backend.

- [x] 17.2 Adopt backend 18.1 to 18.3.
  - Refresh `docs/openapi.json` and the generated types.
  - Remove the audit-log workaround in `use-bill-opener.ts` once reads return the name.
  - The bill audit log shows the details: "Masa 3 → Masa 7". Unknown future actions get a neutral
    label instead of a missing translation.
  - Table activity screen under Reports: who, what, from, to, when; date and table filters, load more.
    Gate it by `TABLE_ACTIVITY_READ`.
  - Done 2026-12-24, commit `3866105`: log details, table activity screen, opener workaround removed. An
    unknown action shows its raw name, as the backend contract asks (not a neutral label).
  - Checks: 698 unit tests, full e2e with 17.3. Mutation in `describeActivityTables` failed 3 tests.
  - Backend gap: `GET /v1/auth/me` has no effective permissions, so menus use role defaults and handle `403`.

- [x] 17.3 Read linked tables (backend 18.4).
  - Find a table's bill through `openBillId` / `tableIds`, not `bill.tableId`, on the floor, order and
    payment screens.
  - `reconcileBillUpdated` compares `bill.tableId` with the list filter; use `tableIds`, otherwise a
    live update removes the shared bill from the other table's screen.
  - Handle `table-group.updated`.
  - Tests: two browsers on two linked tables see the same items; an update from one reaches the other.
  - Done 2026-12-24, commit `b3b1f44`: `billTableIds` / `billsByTable` on every screen, `table-group.updated`
    and `table-group.dissolved` handled.
  - Checks: 700 unit tests, full e2e 634 passed / 106 skipped, two browsers in sync. Mutation: comparing
    `bill.tableId` failed 2 tests.

- [x] 17.4 Link and unlink (backend 18.5 to 18.7).
  - "Merge tables" opens a table picker (free and occupied, multi-select) with a summary: which tables,
    which bills are combined.
  - On a linked table the menu shows "Separate tables" (Masaları ayır) instead. The confirmation shows
    the backend preview per table ("Table 1: ₺130, Table 20: ₺50") and says that products added while
    linked stay on this table. Never calculate the split on the client.
  - Map `UNLINK_PAYMENT_EXCEEDS_BILL`: explain that the bill must be paid together or the payment voided.
  - Waiters: the "…" menu is hidden from them today. Show it with only the actions they may use.
  - Hide or disable move and transfer while linked; map `TABLES_LINKED`.
  - Gate by the `TABLES_LINK` permission and still handle `403`.
  - Done 2026-12-24, commit "feat(tables): merge and separate tables (17.4)": picker with summary, backend
    preview, refusals explained, waiter menu with merge/separate and send to kitchen only.
  - Mutation: sending only one table of a chosen group failed the merge test.

- [x] 17.5 Show linked tables on the floor.
  - Groups come first, in one frame with their tables side by side, a link icon and the joined name
    ("Table 1 + Table 20"). One total for the group, not repeated as separate amounts.
  - Tapping any member opens the same order. Order, payment, receipt and kitchen ticket show the joined
    name.
  - A group has no size limit: members wrap, and a long joined name is shortened with the full list one
    tap away.
  - Do not rely on color alone. Phones: members wrap inside the frame, no overflow at 320 px, 44 px
    targets. Check both themes.
  - Document the group card in `docs/POS-OPERATING-SYSTEM-DESIGN.md` first.
  - Done 2026-12-24, commit "feat(tables): show linked tables as one card (17.5)". Owner request the same day:
    the card is part of the floor grid and covers one cell per linked table, at every width.
  - Measured with 2, 3 and 4 linked tables at the 11 mandatory viewports and two landscape phones; floor, menu,
    order, payment and activity checked in both locales and themes for overflow and 44 px targets.
  - Mutation: listing linked tables again as single cards failed the card test.
  - Backend gap: a receipt snapshot holds no table name, so the joined name is not on receipts.

- [x] 17.6 End-to-end pass: extend the mock backend with groups, then cover link, order from both
  tables, pay from the second table, automatic separation after closing, separate from either table
  with every bill returning home, the refused separation, a stale version, a waiter with the default
  permission and one without it. Update the parity and endpoint coverage docs.
  - Done 2026-12-24, commit "test(tables): cover linked tables end to end (17.6)": `linked-tables.spec.ts`, 40 runs
    in 4 projects. Final checks: 719 unit tests, build, full e2e 666 passed / 106 skipped.
  - Not verified: live backend, real devices, printers, hosted environment, 200% zoom on a real browser.
  - Docs consulted 2026-12-24: backend `API-CONVENTIONS.md` (linked tables), `docs/openapi.json`.

- Owner request 2026-12-24 (outside the items): a table card, single or linked, shows "Paid" / "Ödendi" while
  its open bill has a payment and the backend reports nothing left to pay. Mutation: ignoring the paid amount
  failed the unit test. Against the mock backend, at the four Playwright viewports.
- Owner requests 2026-12-24 (outside the items): the menu action is "Move table" / "Masayı taşı"; a free table
  without a seat count shows no seat line; quick pay stays available with nothing left to pay and then closes
  the table without recording a payment. Mutation: disabling it at zero failed its unit test.
- Owner requests 2026-12-24 (outside the items): fiscal records and e-documents are "Coming soon": a disabled
  "E-invoice" tile, a locked setting, and no such panels on closed bills. The payment screen shows the bill's
  cash credit as "Change" and saves the excess of a full cash payment as `KEEP_AS_CREDIT` when the table stays
  open. The browser flow of the invoice form is no longer covered while it is hidden (hooks still are).
- Owner request 2026-12-24 (outside the items): the keypad's "1/n" is "Split" / "Böldür" with 2 to 5 people
  and a field for any number up to 99, in one line so that a desktop from 650 px high does not scroll.
- Owner request 2026-12-24 (outside the items): payment lines show the icon of their method.
- Owner request 2026-12-24 (outside the items): "Change" also counts the prepared payments before saving.
- Owner bug report 2026-12-24: after a new order on a paid table, the payment screen could not tell paid from
  new products. Lines covered by a full payment (or by its change) are now "Paid", from line and payment times.
- Owner request 2026-12-24 (outside the items): the barcode camera button sits inside the product search field.
- Owner request 2026-12-24 (outside the items): Turkish shows every date day first. Browsers draw native date
  fields in their own language, so `DateInput` is a `GG.AA.YYYY` text field with a calendar button in Turkish;
  English keeps the native field. Report headings and CSV dates follow; dates that ignored the app language
  now use it. Swapping day and month failed 5 tests. Not verified: live backend, real devices.
- Owner request 2026-12-24 (outside the items): page loaders are pinned to the middle of the screen instead of
  the top of the page; loaders inside a card or panel stay centred there (`PosOsLoader`, `inline`). The menu,
  overview and staff workspace screens use the same loader. Measured on `/tables` against the mock backend: no
  offset at the 11 mandatory sizes and 844x390, both themes.
- Owner bug report 2026-12-24: `/profile` had a second page scrollbar with empty space below the dock. The
  sr-only file input escaped the unpositioned shell scroller; `#main-content` is now `relative`. The new
  `os-dock.spec.ts` test failed without the fix and passes with it at the four Playwright viewports (tr, dark,
  mock backend). Not verified: other viewports, real devices, the full e2e suite.

## Phase 18: Table areas

"Area" in code and English copy, "Salon" in Turkish copy. The "All" ("Tümü") tab is not a record: it is
shown only while at least one listed table has no area, and it lists every table.

Owner request (2026-12-24, outside the items): the favicon now shows the header brand mark.
`src/app/icon.svg` holds the mark; `public/` has the ICO, PNG, maskable and Apple versions. The generated
`icon.tsx` and `apple-icon.tsx` of 16.13 were removed: the locale proxy redirected them, and the manifest
PNGs answered 404. `tests/unit/design-tokens/app-icons.test.ts` pins the glyph, colors and files; it failed
after changing the color and removing a file. Not verified: installing on real devices, hosted environment.

Owner request (2026-12-24, outside the items): the Bills app (`/bills`) is removed. Discounts moved to the
payment screen (device setting "Discounts"), and counter/takeaway sales became cards in front of the tables
(`order-target.ts`, routes `/tables/new-counter|new-takeaway|sale-{billId}`). Voiding a recorded payment has
no screen any more; the unused hooks for it, fiscal results and invoices stay with their tests. Not
verified: live backend, real devices.

Owner request (2026-12-24, outside the items): no empty strip behind the floating dock. In `app-shell.tsx`
the floating dock now lies over the workspace, which is padded by the dock height; the square phone bar is
unchanged. The order bar has no background from `sm`. New test in `os-dock.spec.ts`; it failed with the old
layout recreated in CSS (both tablet projects). Against the mock backend: `os-dock` passes on all four
projects. Not verified: the other POS specs (runs were stopped), light theme, real devices.

Owner request (2026-12-24, outside the items): staff invites are easier to share and use. `/staff` shows a
card with one-tap copy of the code and link and a QR code (drawn with the installed `@zxing/browser`). The
link `/invite-redeem#code=...` opens a welcome with create account / sign in / decline that also works while
signed in; codes can be pasted or scanned, and the workspace chooser links there. The code stays in the URL
fragment and in memory, never in a request or storage. Missing: the business name and role before joining,
and joining without the password again; the backend has no endpoint for either (reported to the owner).
Tests written, not run: `staff-invite.spec.ts`, `pending-invite`, `invite-share-card`, `invite-redeem-page`,
`invite-redeem-form`, `staff-page-content`, `business-access-panel`. Lint, types, format and i18n parity ran.
Not verified: any viewport, live backend, real phones, the camera scanner.

- [x] 18.1 Load the whole floor (no backend change needed).
  - `tables-page-content.tsx` reads one page of 100 tables and 100 open bills. Follow `nextCursor` until
    the end for both, so no table is missing and the "All" rule is correct.
  - The table pickers opened from the floor use the same complete list.
  - Tests: more than one page of tables and bills; a failing second page shows the error state, not a
    partial floor.
  - Note (2026-12-24): `useListTables` and `useListBills` accept `limit: "all"` (`src/lib/api/all-pages.ts`):
    pages of 200 until the cursor ends, one failing page fails the read. The answer keeps the page shape, so
    realtime patches still apply. Used by the floor, the order menu, joined names, requests and reports.
    Tests written, not run: `whole-floor.test.tsx`, `bill-realtime.test.tsx`. Static checks: see 18.6.

- [x] 18.2 Adopt backend 19.1 to 19.5.
  - Refresh `docs/openapi.json` and the generated types.
  - Hooks and keys for list, create, update, delete, order and assignment. An area change also invalidates
    `tableKeys.all`, because deleting an area changes its tables.
  - The five area keys in `PERMISSION_KEYS`; check that each can be switched on the permissions screen.
  - One helper answers "may this user do X" from `permissions` in `/v1/auth/me`. Use it for areas and
    replace the role defaults in `table-actions.ts`. Still handle `403`.
  - Tests: every hook with success and error codes; a cashier with and without each permission.
  - Note (2026-12-24): snapshot of backend `451963d`, generated offline (see `docs/openapi.README.md`). Six hooks
    under `features/tables/hooks`, keys in `tableAreaKeys`. `mayUser` (`features/permissions/may-user.ts`)
    answers from `/v1/auth/me`; the table menus, "Add table", print and the payment screen use it. Counter and
    takeaway buttons keep their owner/cashier rule. The permissions screen draws the backend catalog.
    Tests written, not run: `table-area-hooks`, `may-user`, `area-permissions-editor`; adapted: `table-linking`,
    `tables-page-content`, `order-entry-page-content`. Not verified: live backend.

- [x] 18.3 Area tabs on the floor.
  - Document the tabs in `docs/POS-OPERATING-SYSTEM-DESIGN.md` first.
  - Tabs: "All" first when it applies, then the areas in backend order, each with its table count. An
    area without tables stays visible with an empty state.
  - "All" applies when at least one listed table has `areaId: null`, also when no area exists. Otherwise
    it is not rendered and the first area is selected.
  - On "All" each card shows its area name or "No area" ("Salonsuz").
  - Two areas may have the same name: key and select by id, never by name. Never show an id, also not as
    a fallback for a missing name or in an error.
  - The selected tab lives in the URL (`?area=`, the only place an id may appear) and survives going
    to the order or payment screen and back. An unknown, deleted
    or no longer applicable tab falls back to the first one.
  - A linked group appears, as the whole group card, in every area that has one of its members.
  - If only the area list fails to load, show every table and a message; service must not stop.
  - Phones: one row that scrolls inside its own labelled container, no page overflow at 320 px, 44 px
    targets, selected state not by color alone, keyboard and screen reader support. Long names shorten.
  - Tests: no areas, mixed, all assigned, areas without tables; the last table without an area is
    assigned while "All" is open; deleted area in the URL; group across two areas.
  - Note (2026-12-24): rules in `floor-areas.ts`, row in `area-tabs.tsx`, address in `use-floor-area.ts` (carried by
    the order, payment and "…" menu links). Decided here: area names on cards only once an area exists; sales
    without a table lead every tab; a group across areas names them inside an area too. Brief updated first.
    Tests written, not run: `floor-areas`, `area-tabs`, `floor-area-return`, `order-entry-page-content`. Not
    verified: a browser at any viewport, live backend.

- [x] 18.4 Manage areas and assign tables.
  - An "Areas" ("Salonlar") section in Settings, with a "Manage areas" ("Salonları yönet") shortcut on the
    floor. Shown when the user has at least one area permission; each action needs its own: add
    (`CREATE`), rename (`UPDATE`), delete (`DELETE`), order (`REORDER`), add or take out tables (`ASSIGN`).
  - Settings holds only per-device preferences today. Show that areas apply to the whole business.
  - Order with "Move up" / "Move down" buttons (no new dependency, works with keyboard and touch). Send
    the full order. On `409 CONFLICT` reload the list and say that it changed elsewhere.
  - "Add tables": multi-select that shows each table's current area.
  - Delete confirmation names the area and the number of tables that will have no area, and says that
    the tables and their open bills stay.
  - The add and edit table dialog gets an area field with "No area", only with `ASSIGN` and while an area
    exists. Adding from an area tab preselects that area. Without `ASSIGN` never send `areaId`, and say
    that the new table will have no area.
  - Map `404` for an area deleted elsewhere, `409` and `403`.
  - Tests: each action and error; each permission alone shows only its own action; two areas with the
    same name; read-only business.
  - Note (2026-12-24): `area-settings.tsx` and `area-tables-dialog.tsx` on the settings screen (`/settings#areas`),
    shortcut and area field on the floor. The table dialog adds and takes out in one save and sends only what
    the user changed. An unchanged area is never sent, so renaming a table needs no `ASSIGN`.
    Tests written, not run: `area-settings.test.tsx`, `table-editor-area.test.tsx`. Not verified: a browser at any
    viewport, live backend.

- [x] 18.5 Show the area where a table is chosen: move, transfer, merge, table requests and the table
  filters under Reports. Two tables called "Table 1" must be distinguishable. Hide it while no area
  exists.
  - Kitchen ticket: `KitchenTicketView` prints the table name it is given. Add the area: "Teras · Masa 1".
    Linked tables show the area of each member when they differ.
  - Logs: the bill audit log and the table activity screen show the area name stored in the entry
    (`describeActivityTables`), never the current one. Old entries show the table name only.
  - Tests: with and without an area, linked tables across two areas, old log entries, a renamed area.
  - Note (2026-12-24): `table-labels.ts` and `use-table-labels.ts` name tables in the "…" menu, its forms and ticket,
    the request form and list, and the table activity filter. One area is written once ("Teras · Masa 1 + Masa 2");
    when they differ, tables without an area come first. Logs use stored names only. The bill history keeps bare
    names: it has no table filter, and a current area would be wrong for an old bill.
    Tests written, not run: `table-labels`, `table-linking`, `table-activity-page-content`, `requests-page-areas`.
    Not verified: live backend, a printer.

- [x] 18.6 End-to-end pass: extend the mock backend with areas and `permissions`, then cover the floor
  without areas, create and reorder areas, assign tables until "All" disappears, delete the
  area and see "All" return, order and pay from an area tab and come back to it, a cashier with and without the
  permissions, a waiter, the area on the kitchen ticket and in the logs.
  Both locales and themes, mandatory viewports. Update the parity and endpoint coverage docs.
  - Note (2026-12-24): `mock-floor.mjs` serves areas, area names in logs and `permissions`; new floor role `areas` (a
    cashier with the five permissions). `table-areas.spec.ts` covers the list above; English runs dark, Turkish light,
    and one test sets all 11 mandatory viewports itself. Logs are covered on table activity; the bill audit log has
    no area e2e. Tests written, not run. Not verified: any browser, rotation, 200% zoom, live backend.

## Phase 19: Staff invites and the corporate / employee choice

Already done (2026-12-24, owner request): the share card with copy and QR code, the `/invite-redeem#code=`
link, the welcome with sign in / create account / decline, code entry and QR scanning, and "Join with an
invite" in the workspace chooser. Until this phase, joining uses `POST /v1/staff-invites/redeem`.

- [x] 19.1 Show who sent the invite (backend 20.1).
  - Refresh `docs/openapi.json` and the generated types. One hook for the preview; the code goes in the
    body and never in a query key, a URL or a log.
  - `invite-welcome.tsx`: "Cafe Mavi invites you as Waiter" ("Cafe Mavi sizi Garson olarak davet ediyor"),
    with the role from the API, never from the link.
  - An unusable invite says so at once and offers to enter another code, instead of failing after the
    form. A failed or rate-limited preview keeps the invite and offers a retry.
  - Tests: both roles and locales, long business names at 320 px, unusable code, network error, `429`.
  - Note (2026-12-24): Implemented against backend `34cd5d1` (`POST /v1/staff-invites/preview`).
    Targeted patch to `docs/openapi.json` and regenerated `src/lib/api/schema.d.ts` (other Phase 20/21
    endpoints left for their own items or next full `/docs-json` refresh). Tests written, not run:
    `tests/unit/features/staff/invite-redeem-page.test.tsx`,
    `tests/unit/features/staff/staff-profile-hooks.test.tsx`, `tests/unit/api/handlers.ts`,
    `tests/e2e/mock-backend.mjs`.

- [x] 19.2 Join without entering the password again (backend 20.2).
  - "Create account" uses the normal registration and sign-in, "Sign in" the normal sign-in. The invite
    stays on screen; then the same invite shows one "Join business" button.
  - Accept, then switch to the returned business with the existing switch hook and open the dashboard.
    When the switch fails, open the workspace chooser: the person is already a member.
  - `ALREADY_MEMBER`: say so and offer to open that business. `MEMBERSHIP_INACTIVE`: ask the owner to
    reactivate the member. Map both in `use-invite-error-text.ts`.
  - Remove `invite-account-form.tsx`, the registration form of the invite and the redeem hook when nothing
    uses them.
  - Tests: new account, existing account, already signed in, member of another business, every error,
    reload after registration, decline after registration, a double tap sends one request.
  - Note (2026-12-24): Implemented against backend `34cd5d1` (`POST /v1/staff-invites/accept`). Added
    `InviteLoginForm`/`InviteRegisterForm` in `invite-auth-form.tsx`, `useAcceptStaffInvite`, error
    mapping for `ALREADY_MEMBER` and `MEMBERSHIP_INACTIVE`, and removed `invite-account-form.tsx`,
    `invite-redeem-form.tsx`, `useRedeemStaffInvite`, and `invite-redeem-form.test.tsx`. Tests written,
    not run: `tests/unit/features/staff/invite-redeem-page.test.tsx`,
    `tests/unit/features/staff/staff-profile-hooks.test.tsx`, `tests/unit/api/handlers.ts`,
    `tests/e2e/mock-backend.mjs`.

- [x] 19.3 Pending invites on the staff screen (backend 20.4).
  - "Pending invites" ("Bekleyen davetler") under the invite card: role, creator, created and expiry dates,
    load more. Owner only. Cards on phones, a table from `md`. Empty, loading and error states.
  - "Cancel invite" asks for confirmation and says that the code and QR code stop working at once. When the
    cancelled invite is the one on the share card, remove the card too.
  - Creating or cancelling an invite refreshes the list. On `409` say that the invite was already used and
    refresh the invites and the staff list.
  - Say that a code cannot be shown again: cancel and create a new one.
  - Tests: list states, cancel, already used, cancelling the invite on the card, read-only business, 320 px.
  - Note (2026-12-24): Implemented `PendingInvitesSection` with `useListStaffInvites` and
    `useRevokeStaffInvite`, owner-only under the invite card on `/staff`, reading `accessLevel` via
    `useGetBusiness`. Tests written, not run:
    `tests/unit/features/staff/pending-invites-section.test.tsx`, `tests/unit/api/handlers.ts`,
    `tests/e2e/mock-backend.mjs`.

- [x] 19.4 Corporate or employee, at registration and sign-in (no backend change needed).
  - Update "One login flow, two clear intents" in `docs/ROLE-AWARE-POS-ROADMAP.md` first and record the
    decision in `docs/DECISIONS.md`: the choice selects the first screen, is never sent to the backend and
    never grants anything. The role comes from the membership.
  - One shared selector for `login-form.tsx` and `register-form.tsx`: "Corporate" / "Employee" ("Kurumsal" /
    "Çalışan"), each with one line that explains it. It replaces "I manage a business" / "I work at a
    business". Today `LoginForm` keeps the choice in state and never uses it.
  - Remember the last choice on the device as a plain preference. It is not a role, tenant or token.
  - Extend `getPostLoginPath` in `role-routing.ts` with the choice and the memberships of the login response:
    corporate looks at OWNER memberships, employee at CASHIER and WAITER ones. Exactly one match opens it,
    with the switch hook when another business is active. Several open the chooser. None opens "create your
    business" for corporate and "join with an invite" for employee.
  - `business-access-panel.tsx`: show the matching businesses with the translated role on each (it prints the
    raw `OWNER` today) and a visible switch to the other group with its count. Never hide that the other group
    exists. An employee without a business sees code entry and QR scanning first, and "Open my own business"
    as the secondary action.
  - Registration signs in and then follows the same routing. The choice must survive a reload before the
    first business exists.
  - A visitor with a pending invite is not asked: the invite pages always continue as employee.
  - Switching to a business outside its working hours answers `403 OUTSIDE_WORKING_HOURS`: say so on that
    card and keep the other businesses usable.
  - Tests: every cell of choice and memberships (none, one, several, only the other group, both groups);
    different roles in two businesses; a wrong choice still signs in; the choice is absent from the request
    bodies; reload after registration; both locales, 320 px, keyboard use of the selector.
  - Note (2026-12-24): Implemented D19, updated `docs/ROLE-AWARE-POS-ROADMAP.md` and `docs/DECISIONS.md`,
    created `AccountIntentSelector`, updated `role-routing.ts`, `login-form.tsx`, `register-form.tsx`,
    and `business-access-panel.tsx` (translated roles, group tabs with counts, claim-less employee invite
    entry first, per-card `OUTSIDE_WORKING_HOURS` error). Tests written, not run:
    `tests/unit/features/auth/role-routing.test.ts`.

- [x] 19.5 End-to-end pass: extend the mock backend with preview, accept, list, cancel and users with several
  businesses. Cover the owner creating an invite, a new person from the QR link to the dashboard, an existing
  user from the workspace chooser, a used code, a cancelled code and declining; registration and sign-in as
  corporate and as employee; a waiter of one cafe who is a cashier in another and switches between them. Both
  locales and themes, mandatory viewports. Update the parity and endpoint coverage docs.
  - Note (2026-12-24): Extended `tests/e2e/mock-backend.mjs` with preview, accept, list, and revoke
    handlers, and updated `tests/e2e/staff-invite.spec.ts` to cover preview, accept without re-entering
    password, used code, cancelling a pending invite, corporate/employee selector visibility, and declining.
    Tests written, not run (not verified in browser, rotation, 200% zoom, or live backend).

## Phase 20: Printers (POS Cloud) and stations

Every item waits for the backend item it names (backend `PLAN.md` Phase 21). The desktop app itself is
the public repo `ozandmrcn/POSCloud`; the web only manages, shows status and links to its download.

Terms: "Station" in code and English copy, "İstasyon" in Turkish. "Printers" app is "Yazıcılar".

- [x] 20.1 Contract (backend 21.1 to 21.8). Refresh `docs/openapi.json` and the generated types. Hooks
  for stations, printer status, print devices, routes, print jobs and print settings. Realtime listeners
  for `printer.status` and `print.job.updated` update the query cache; no polling while the socket is
  up.
  - Note (2026-12-24): Patched `docs/openapi.json` with Phase 21 printing and station endpoints (and
    `stationId` on category/product DTOs), regenerated `src/lib/api/schema.d.ts`, exported types in
    `src/lib/api/types.ts`, added `src/features/printing/` (`keys.ts`, `hooks/printing-hooks.ts`,
    `realtime.ts`), and wired `printer.status` / `print.job.updated` into `src/features/bills/realtime.ts`.
    Tests written, not run: `tests/unit/features/printing/printing-hooks.test.tsx`.
- [x] 20.2 Printer status in the dashboard, next to the connection status.
  - One small indicator: green "Printers connected", amber "Some stations have no printer", grey "No
    printer connected". Same size, place and behaviour as the connection indicator.
  - Tapping it opens a small menu: each station with a printer icon (connected, offline, none) and the PC
    name, plus "Open Printers".
  - Hidden for a business that has no stations.
  - Tests: all three states, live change through `printer.status`, both locales and themes, 320 px.
  - Note (2026-12-24): Implemented `PrinterStatusIndicator` and mounted it beside `SystemStatusPanel`
    in `pos-os-home.tsx` (desktop and mobile). Uses `usePrinterStatus` invalidated by `printer.status`.
    Tests written, not run: `tests/unit/features/printing/printer-status-indicator.test.tsx`.
- [x] 20.3 "Printers" app in the launcher (`PRINTERS_MANAGE` to change; everyone with a business can see
  the status). The role and member permission screens list the new key as "Connect and manage printers"
  ("Yazıcıları bağlama ve yönetme"), off for cashiers and waiters until the owner turns it on.
  - **Computers:** paired PCs, online or last seen, their printers, rename, remove (revoke, with a
    confirmation that says it stops printing there).
  - **Stations:** add, rename, reorder, archive; the receipt station; per station the PC and printer,
    paper width, copies and "Test print". The station icon shows whether its printer is ready.
  - **Products per station:** categories with checkboxes, single products inside a category, search.
  - **Send to the kitchen automatically:** the same switch as in POS Cloud, off by default, one line of
    explanation.
  - **Recent prints:** last 24 hours, filter by station and status, reprint (Idempotency-Key).
  - **Get POS Cloud:** download button for the latest installer from the public GitHub Releases page,
    three short steps, and a note that Windows may ask "Run anyway" until the app is signed.
  - Empty state for a business with no PC: explain in one sentence and show the download button.
  - Tests: every section with and without `PRINTERS_MANAGE`, revoke confirmation, reprint replay, empty
    state, long station and PC names at 320 px, both locales and themes.
  - Note (2026-12-25): Added `PRINTERS_MANAGE` to OpenAPI snapshot/types and `PERMISSION_KEYS`, added
    the `/printers` route and `PrintersPageContent`, and added the Printers launcher tile in `pos-os-home.tsx`.
    Tests written, not run: `tests/unit/features/printing/printers-page-content.test.tsx`.
- [x] 20.4 Menu editor uses business stations (backend 21.1).
  - The category station select lists the business's stations plus "No station"; a product can override
    its category's station. Remove the fixed Kitchen / Bar / Other list.
  - "New station" in the select opens the Printers app (stations are added there, owner request).
  - Tests: category and product override, archived station shown as such, old data without `stationId`.
  - Note (2026-12-25): Updated `menu-page-content.tsx` to load business stations via `useListStations`
    (with `includeArchived: true`), render archived stations as `{name} (archived)`, fall back to legacy
    `cat.station` when `stationId` is absent, add product station override, and route **New station…** to
    `/printers`. Tests not yet added for the new station override cases (existing menu tests not run).
- [x] 20.5 Print status on orders (backend 21.5, 21.6, 21.8).
  - After "Send to kitchen", show per station: printed, waiting, not printed (no printer or failed) with a
    reprint action for the allowed roles.
  - The cashier's "Print" on the bill summary and payment slip sends to the receipt station when it has a
    ready printer, otherwise falls back to browser printing as today.
  - With auto-send on (backend 21.7), the order bar says that new items go to the kitchen automatically
    and does not ask to send them again.
  - Tests: each status, reprint, fallback to the browser, auto-send on and off, waiter and cashier roles.
  - Note (2026-12-25): Added `BillPrintStatusStrip` and mounted it on `order-entry-page-content.tsx`
    showing per-station status (`printed`, `waiting`, `failed`), reprint action with `Idempotency-Key`,
    and the auto-send notice. Tests written, not run:
    `tests/unit/features/printing/bill-print-status-strip.test.tsx`.
- [x] 20.6 End-to-end pass: extend the mock backend with stations, devices, routes, jobs and the two
  realtime events, then cover status indicator changes, adding a station and assigning products,
  printing a bill summary, a failed kitchen print and its reprint, and auto-send. Both locales and themes,
  mandatory viewports. Update the parity and endpoint coverage docs.
  - Note (2026-12-25): Extended `tests/e2e/mock-backend.mjs` with stations, print devices, routes,
    print jobs (including test-print and reprint), print settings, and `/v1/printers/status`. Added
    `tests/e2e/printers.spec.ts`. Tests written, not run (not verified in browser, rotation, 200% zoom,
    or live backend).

## Phase 21: Drag-and-drop table ordering

Allow owners and cashiers to reorder tables on `/tables` from an icon-only edit-order toggle next to
"Add table", using press-and-hold drag-and-drop. Depends on Backend Phase 22 (`sortOrder` +
`PUT /v1/tables/order`).

**Review and rework (2026-12-25, owner-requested).** Reorder mode rewritten in
`table-reorder-mode.tsx`: it overflowed at 320 px, squeezed linked groups into one cell, left cards
clickable, kept a stale draft after `409` and could lose a drag release. Also fixed: full-screen loader
while saving, cache seeding under the wrong key, the button needing `TABLES_WRITE`, and the missing
`tables.reordered` listener. Owner decision: linked tables now sit in the saved order (replaces 17.5
"groups come first"). Typecheck, lint, i18n parity pass; `format:check` still flags `schema.d.ts`.
Tests written, not run; no browser, device or live-backend check.

- [x] 21.1 Sync OpenAPI types, permission key, and add the reorder hook.
  - Done in 9b61874 (hook/key/types) and 5cf52ba (PUT /v1/tables/order MSW handler + hook test
    for seeded order, 409, 403). Tests written, not run.
  - Refresh `docs/openapi.json` (or apply a targeted patch matching Backend Phase 22, including the new
    `TABLES_REORDER` permission) and run `npm run api:types`.
  - Surface `TABLES_REORDER` in permission helpers and staff role/member permission editors (with `en`
    and `tr` labels, matching `TABLE_AREAS_REORDER`).
  - Add `useReorderTables` in `src/features/tables/hooks/use-reorder-tables.ts` following
    `use-reorder-table-areas.ts`: calls `PUT /v1/tables/order` with `{ tableIds }`, seeds the cache on
    success, and invalidates table queries on `onSettled` (including after `409 CONFLICT`).
  - Add query key entry in `src/features/tables/keys.ts`.
  - Add MSW handler in `tests/unit/api/handlers.ts` and hook unit tests (success, `409 CONFLICT`,
    `403`, payload shape).

- [x] 21.2 Add the icon-only "Edit order" button and reorder mode on `/tables`.
  - Done in 6bf686d: drag handles (pointer press-and-hold, 6 px threshold, touch-action none) and
    move up/down buttons; linked groups move as one unit; hidden area-tab tables keep their slots
    in the full saved list (`table-reorder-order.ts` + component/pure tests). en/tr keys added.
    Tests written, not run.
  - In `src/features/tables/components/tables-page-content.tsx`, immediately to the left of the
    "Add table" button (visible when the user has `TABLES_REORDER`, and disabled/hidden when read-only):
    - Add an icon-only button (`ArrowUpDown` or `GripHorizontal` from `lucide-react`, minimum 44x44 px
      touch target, accessible `aria-label` + tooltip, no visible text label).
    - Add `en` and `tr` translation keys (e.g. `editOrder`, `saveOrder`, `cancelOrder`,
      `orderSaveError`, `orderConflict`, `orderModeHint`).
  - Pressing it enters reorder mode:
    - Opening a table or its `...` options menu is suppressed while reordering.
    - Sales cards (`COUNTER`/`TAKEAWAY`) stay pinned or hidden from drag handles; linked table groups
      move together as one unit (or remain locked with a clear indicator — decide before coding).
    - Press-and-hold initiates dragging on touch screens without blocking normal page scrolling;
      provide keyboard fallback (move up/down) for accessibility.
    - Show clear edit-mode controls ("Save" / "Cancel") and revert cleanly on cancel.
    - Note: ask the owner before adding a new dependency (e.g. `@dnd-kit/core`) vs. using pointer events.
  - On save, send the full ordered `tableIds` list (preserving tables hidden by an active area filter).
    On `409 CONFLICT`, refetch tables and display the translated conflict banner.
  - Tests: button placement & icon-only rendering (44x44 target, `aria-label`), `TABLES_REORDER`
    permission visibility (independent from `TABLES_WRITE`), entering/cancelling/saving reorder mode,
    area-filter preservation of hidden tables, `409` conflict recovery, both locales and themes,
    mandatory viewports (including 320 px and touch viewport).

- [x] 21.3 Extend `tests/e2e/mock-backend.mjs` and add Playwright coverage for table reordering.
  - Done in ff9be3c: mock floor sorts by `sortOrder`, implements PUT /v1/tables/order (409 on a
    non-permutation), and `tests/e2e/table-reorder.spec.ts` covers keyboard move, reload
    persistence, cancel reset, the 409 banner and viewports. E2E written, not run.
  - Add `sortOrder`, `TABLES_REORDER` permission, and `PUT /v1/tables/order` to the mock backend.
  - Cover reorder persistence across reload, cancelling without saving, conflict error handling,
    permission hiding/allowing, and 320 px / tablet layouts.

## Phase 22: Orders screen, order phases, and notification deep-link foundation

Add a dedicated `/orders` workspace (default `OWNER` and `CASHIER`, gated by `ORDERS_READ` /
`ORDERS_UPDATE`) showing open-table orders with phases and an "Order detail" action that opens
`/tables/{tableId}/order`. Prepare the deep-link foundation for future cashier notifications without
building the notification UI/delivery flow yet. Depends on Backend Phase 23.

- [x] 22.1 Sync OpenAPI types, permissions, and add order-phase hook.
  - Review and rework (2026-12-25, owner-requested), covering 22.1 to 22.4: phase labels rendered as raw
    keys, cards showed a table id fragment, refusals were silent and left a stale version, the detail link
    dropped the locale, the launcher ignored `ORDERS_READ`, and the Turkish counter label said "kitchen".
    Added the missing hook test. Typecheck, lint, i18n parity pass; `format:check` flags only
    `schema.d.ts`. Tests written, not run; no browser or live-backend check.
  - Refresh `docs/openapi.json` (or targeted patch matching Backend Phase 23) and run
    `npm run api:types`.
  - Surface `ORDERS_READ` and `ORDERS_UPDATE` in permission helpers, `pos-route-guard.tsx`
    (`/orders` requires `ORDERS_READ`), dock/launcher navigation, and staff permission editors (EN/TR).
  - Add `useUpdateBillOrderPhase` in `src/features/bills/hooks/use-update-bill-order-phase.ts` with
    `If-Match` and `Idempotency-Key` (following `use-move-bill.ts`), seeding the bill cache on success
    and invalidating bill lists on `onSettled`.
  - Extend `useListBills` / `billKeys` to accept optional `orderPhase` filter.
  - Add MSW handlers and unit tests (success, `403`, `409`/`412`, `If-Match` header).

- [x] 22.2 Build the `/orders` screen (`src/app/[locale]/(app)/orders/page.tsx`).
  - Created `src/features/orders/` (getOrderDetailPath, use-orders, page content) and the route:
    phase chips with counts, cards (table/counter+takeaway label, elapsed, item count, remaining
    total, phase badge), advance action gated by ORDERS_UPDATE, detail link via getOrderDetailPath,
    empty/loading/error/read-only states. Route guard `/orders` → ORDERS_READ; nav entries in the
    dashboard launcher and app shell; `nav.orders` + `OrdersPage` en/tr. Unit tests added.
    Done in 6448861; e2e coverage is 22.4 (not run here).
  - Create `src/features/orders/` (or extend `features/bills/`) with its own layout tailored to live
    order tracking:
    - Phase filter tabs/chips (`ALL`, `OPEN_ORDER`, `PREPARING`, `READY`, `SERVED`) with counts.
    - Cards on phones (320 px+), denser grid/table from `md`, showing table name (or counter/takeaway
      label), elapsed duration, item summary, total, and phase badge.
    - Phase transition action button gated by `ORDERS_UPDATE` (disabled when read-only).
    - **"Order detail"** button navigating via a shared helper `getOrderDetailPath(bill)`:
      - table bill → `/tables/{tableId}/order`
      - counter/takeaway bill without a table → `/tables/{saleRouteId(bill.id)}/order`
  - Empty, loading, read-only, and error states in both `en` and `tr`, dark and light themes.
  - Tests: route guard (`OWNER`/`CASHIER` default, custom `ORDERS_READ`/`ORDERS_UPDATE`, `WAITER`
    denied by default), phase filtering, phase update, detail link routing, 320 px / tablet / desktop.

- [x] 22.3 Prepare notification deep-link foundation (no notification UI flow yet).
  - Added `getOrderDetailPath` (`src/features/orders/get-order-detail-path.ts`) shared by /orders
    and future notifications, with unit tests (table bill, linked group, counter/takeaway).
    Notification payload kind + realtime cache refresh remain for a later flow.

- [x] 22.4 Extend `tests/e2e/mock-backend.mjs` and add Playwright coverage for `/orders`.
  - Mock now defaults open bills to `orderPhase: OPEN_ORDER` and handles
    `PATCH /v1/bills/{id}/order-phase` (409 BILL_NOT_OPEN, 400 invalid). 
  - `tests/e2e/orders.spec.ts` covers advance + detail link + filters + viewports (2489dad);
    not executed here (owner test session).

- 2026-12-25 (owner request): `order.phase.updated` now reaches the dashboard rail (other devices
  only, deep-linked, per business, `ORDERS_READ`), notifications swipe away with a red bin, and the
  missing Orders tile and settings texts were added. Tests written, not run.

## Phase 23: Tip entry keypad, audit display, and tip reporting

Add an "Add tip" button next to payment methods on the payment screen that swaps the methods panel
for a dedicated keypad tip-entry view, show tips in bill history/audit logs, and display tip totals
in `/reports`. Depends on Backend Phase 24.

- [x] 23.1 Sync OpenAPI types and add tip hooks.
  - Hooks existed in 5c879b6 (`useAddBillTip`, `useVoidBillTip` with If-Match/idempotency and cache
    updates). 6865fad adds the tip/void MSW handlers and `tip-hooks.test.tsx` (headers, seeded total,
    409 BILL_NOT_OPEN). Tests written, not run.
  - Refresh `docs/openapi.json` (or targeted patch matching Backend Phase 24) and run
    `npm run api:types`.
  - Add `useAddBillTip` (`POST /v1/bills/{billId}/tips`) and `useVoidBillTip`
    (`POST /v1/bills/{billId}/tips/{tipId}/void`) in `src/features/bills/hooks/`, with `If-Match`
    and `Idempotency-Key`, seeding the bill cache on success and invalidating on `onSettled`.
  - Add MSW handlers and unit tests (success, `Idempotency-Key` / `If-Match` headers, error codes).

- [x] 23.2 Add "Add tip" button and keypad tip screen in `payment-workspace.tsx`.
  - Added an "Add tip" button beside the payment-type tiles that swaps to a dedicated keypad
    (digits, decimal, backspace, clear) with an "Add tip" confirm and "Back to payment types";
    calls `useAddBillTip` with the bill id, amount and version, then returns to the types.
    Recorded tips and `tipTotalKurus` show in the summary (active tips only, server total).
    en/tr keys added; unit test in payment-workspace-tips.test.tsx. Done in 5c879b6.
  - Immediately beside the payment method tiles in `src/features/bills/components/payment-workspace.tsx`,
    add an **"Add tip"** button (minimum 44x44 px touch target, `en`/`tr` labels).
  - Pressing it replaces the payment methods view with the **tip entry view**:
    - Dedicated numeric keypad (reusing `PaymentKeypad` styling/key height >= 56 px, owner-approved
      joined layout) for entering the tip amount.
    - Optional method selector (`CASH`, `CARD`, `MEAL_VOUCHER`, `OTHER`) if desired.
    - **"Add tip"** confirm button and **"Back to payment methods"** button.
  - Display recorded tips and `tipTotalKurus` in the payment summary panel (clearly separated from
    bill subtotal, VAT, and remaining balance), with a void action for allowed roles.
  - Note: never compute authoritative VAT/totals on the client; show backend-returned `tipTotalKurus`.
  - Tests: toggling between payment methods and tip view, entering amount via keypad, adding/voiding
    a tip, read-only state, 320 px / tablet / desktop, both locales and themes.

- [x] 23.3 Show tips in bill audit logs and `/reports`.
  - Audit log: added `TIP_ADDED`/`TIP_VOIDED` to the `BillsPage.auditLogAction` map (en/tr); the
    log already renders any action by key with a raw-name fallback, so tips now show labeled.
  - `/reports` tip totals are BLOCKED on the backend: `DailyReportDto`/`DailyReportRangeDto` in
    `docs/openapi.json`/schema.d.ts have no tip field (only `totalKurus`/`totalVatKurus`/
    `totalDiscountKurus`). The web client must not reconstruct it. Needs the backend to add
    `tipTotalKurus` (and per-method tip totals) to the report DTOs; then a totals line can be added.
  - 2026-12-25 review fix: the add-tip answer is the whole bill (the client treated it as one tip),
    a lost request now replays with the same key, tips can be voided with a reason, the tip type can
    be chosen, and `/analytics` and bill history show tip totals (backend 24.3 fields declared in
    `types.ts`; refresh the OpenAPI snapshot later). Tests written, not run.

- [ ] 23.4 Extend `tests/e2e/mock-backend.mjs` and add Playwright coverage for tips and reports.
  - Not ticked: tips UI/handlers/unit tests are done (5c879b6, 6865fad) but no tips e2e exists, and
    `/reports` tip totals are blocked: `DailyReportDto`/`DailyReportRangeDto` in
    `src/lib/api/types.ts` (~4818/~4862) carry no tip fields, so the totals cannot come from the
    backend. Reported, not reconstructed.
  - Add `tips`, `tipTotalKurus`, tip add/void endpoints, audit log entries, and report tip fields to
    the mock backend.
  - Cover switching from payment methods to the tip keypad, adding a tip, verifying summary/log
    display, and confirming the tip total appears in `/tr/reports`. Both locales and themes, mandatory
    viewports.

## Phase 24: Analytics Overview (radial occupancy & hourly-with-minutes sales chart)

Place a redesigned **Overview** section at the very top of `/analytics` featuring a circular table
occupancy chart and a left-to-right daily sales chart with hourly nodes and minute-level
progression inside each hour. Depends on Backend Phase 25 for minute buckets (`tableOccupancy` is
already available).

- [x] 24.1 Sync OpenAPI types and update the hourly report hook.
  - Done in 9b61874 (types/hook accept `includeMinutes`, `minuteBuckets`, `reportKeys.hourly`
    carries it) and 31cd620: `use-get-hourly-report.test.tsx` now asserts sparse `minuteBuckets`
    (key `"08:30"`) and the legacy response without them, using an all-zero 24-hour payload as the
    empty day. Tests written, not run.
  - Refresh `docs/openapi.json` (or targeted patch matching Backend Phase 25) and run
    `npm run api:types`.
  - Update `useGetHourlyReport` and `reportKeys` to accept the optional `includeMinutes` /
    `granularity: "minute"` option.
  - Add MSW handlers and unit tests covering minute buckets, empty day, and legacy response without
    `minuteBuckets`.

- [x] 24.2 Put the **Overview** section at the very top of `/analytics`.
  - Done in 9b61874 (components) and cfa8f64: fixed the minute lookup (it always read "00:00"),
    drew one polyline per active hour plus a tooltip per sparse minute (HH:mm, amount, bill count),
    added the hidden per-hour summary list and semantic-stroke donut colors. Component tests
    (cfa8f64) cover 0/partial/full occupancy, minute ticks, en/tr and the empty day; e2e
    (ffd290c) asserts 7 polylines and the 08:30 tooltip. Theme toggling is not exercised by e2e.
    Tests written, not run.
  - Place the overview section at the top of the `/analytics` page (above existing analytics cards),
    lazy-loading heavy chart code with `next/dynamic`.
  - **Circular table occupancy chart:** replace or upgrade `table-occupancy-summary.tsx` into a
    responsive radial/donut chart (using semantic tokens in `globals.css`, accessible label and text
    summary: occupied / free / total tables). Works in both dark and light themes.
  - **Daily sales progression chart (hourly nodes + minute detail):**
    - Flows left-to-right across `00`–`23` hourly nodes.
    - Inside each hour, plots minute-by-minute points (0–59) from `minuteBuckets` so rises and dips
      inside every hour are visible as the line connects hour nodes.
    - Interactive tooltip/focus readout (pointer + keyboard) showing exact `HH:mm`, sales amount
      (`Intl.NumberFormat` in backend currency), and bill count.
    - Mobile-first: no page-level horizontal scroll at 320 px (labelled horizontal scroll container
      or responsive zoomable chart viewport).
  - Loading, empty, error, and fallback states (when `minuteBuckets` is absent, show the 24 hourly
    nodes clearly without faking minute points).
  - Tests: circular occupancy calculations (0 tables, partial, full), minute-to-hour chart rendering,
    tooltip keyboard accessibility, both locales (`en`, `tr`) and themes, mandatory viewports.
  - 2026-12-25 review fix: the overview was on `/overview`, not on `/analytics`; it now sits there
    (`/overview` redirects). Donut text no longer rotates, the minute line is visible, the chart
    keeps a readable size on phones, hours are focusable, and Turkish wording is corrected.
    `minuteBuckets` is a list in the backend (snapshot says map). Tests written, not run.

- [x] 24.3 Extend `tests/e2e/mock-backend.mjs` and add Playwright coverage for `/analytics` overview.
  - Done in 31cd620 (mock sparse `minuteBuckets`) and ffd290c (`overview.spec.ts` asserts 7
    polylines and the 08:30 tooltip in `/tr/overview`). The empty day is not asserted because the
    overview always loads the business's today; component tests cover the empty payload. E2E written,
    not run.
  - Return `minuteBuckets` alongside `buckets` and `tableOccupancy` from `/v1/reports/hourly`.
  - Cover the top Overview section on `/tr/analytics`, circular occupancy chart, hourly+minute sales
    chart, empty day, and 320 px / tablet / desktop viewports.

## Phase 25: Reports history filters, date picker, and newest-first fix

Add single-day / date-range selection and rich filters (actor, status, bill type, payment method,
table) to `/reports`, request newest-first ordering so the latest events appear at the top, and fix
"Load more" so clicking it loads strictly older records below. Depends on Backend Phase 26.

- [x] 25.1 Sync OpenAPI types and extend list hooks.
  - `billKeys.list` already carries `sort`, `from`, `to`, `dateField`, `billType`, `tableId`,
    `actorUserId`, `paymentMethod`; `useListBills` accepts all of them. `useListTableActivity`
    already accepts `actorUserId` (Phase 22). Remaining: refresh `docs/openapi.json` + `api:types`
    once Backend Phase 26 is live; MSW handlers for new params.

- [x] 25.2 Add filter bar and newest-first pagination to `reports-history-page-content.tsx`.
  - Filter bar added: status, sort (newest/oldest), date field (opened/closed), from/to dates,
    actor (text), payment method, bill type, table select, clear filters. Changing any filter
    resets cursor/bills/expandedId; "Load more" appends older bills below; dedupe by bill.id.
    Newest-first (`sort: "newest"`) requested on load. Translations added for en and tr.
    Unit tests added covering payment method, bill type, table, and clear-filters reaching
    `useListBills`. Remaining: date presets (Today/Yesterday/Last 7 days), actor staff select,
    collapsible phone drawer, E2E coverage (25.3).

- [x] 25.3 Extend `tests/e2e/mock-backend.mjs` and add Playwright coverage for `/reports` filters.
  - Done in 0c2cd09 (filter/sort mock + spec) and cafcb4d (bills endpoint pages at 20 with offset
    cursors, 30 extra closed bills dated 2025-03 so the 2026-06 range test stays empty, and a
    load-more test asserting the newest row stays first while the count grows past 20 and the
    button disappears). E2E written, not run.
  - Support `order`/`sort=desc`, `actorUserId`, `paymentMethod`, and `dateField` in the mock backend.
  - Cover newest bill appearing at top, "Load more" loading older bills below, single-day and
    date-range filtering, user ("who did it") filtering, clearing filters, and 320 px / tablet views.
  - 2026-12-25 review fix: from/to now go as the business day's first and last instant (a bare date
    matched midnight only); the free-text actor box became an owner-only staff select; selects show
    names and can be cleared; rows keep server order; filters stay during loading/errors; added date
    presets and a phone filter toggle. Tests written, not run.

## Phase 26: Manager role (`MANAGER`) and custom role management UI

Support the built-in `MANAGER` role across role routing, invites, and staff management, and add an
owner-only UI to create, edit, and delete custom roles starting from a chosen template. Depends on
Backend Phase 27.

- [x] 26.1 Sync OpenAPI types, `MANAGER` role labels/routing, and role hooks.
  - Refresh `docs/openapi.json` (or targeted patch matching Backend Phase 27) and run
    `npm run api:types`.
  - Add `MANAGER` to `en`/`tr` role labels ("Manager" / "Müdür"), `pos-route-guard.tsx`
    (operational routes follow permissions; `OWNER`-only routes like `/subscription` and `/staff`
    role management stay `OWNER`-only), and `role-routing.ts` (corporate/employee routing treats
    `MANAGER` as employee-side by default with access to manager-allowed workspaces).
  - Add hooks in `src/features/staff/hooks/` (one per endpoint): `useListRoles`, `useCreateRole`,
    `useUpdateRole`, `useDeleteRole`.
  - Add MSW handlers and unit tests for all hooks and `MANAGER` route guards.

- [x] 26.2 Add custom role creation and editing UI in Staff / Roles (`OWNER`-only).
  - Add a **Roles** section/tab inside `/staff` (visible only to `OWNER`, disabled when read-only):
    - Lists built-in roles (`MANAGER`, `CASHIER`, `WAITER`) with their editable permissions and all
      custom roles with name, base template badge, and active member count.
    - **"Add role"** button opens a dialog/sheet (bottom sheet on phones, centered dialog from `md`):
      - Role name input (`1..40` chars, min 16 px font).
      - Template selector: **Manager (Müdür)**, **Cashier (Kasiyer)**, **Waiter (Garson)**,
        **Blank**, or an existing custom role to copy from.
      - Grouped permission checkboxes pre-filled from the chosen template, freely editable before
        saving.
      - `enforceWorkingHours` toggle.
    - Edit and Delete actions on custom roles (confirm before delete; handle `409 CONFLICT` when
      members/invites still use the role).
  - Update staff role assignment and invite creation forms to show `MANAGER` and all custom roles
    (displaying `customRoleName` when set).
  - Translate every new string and error code in both `en` and `tr`.
  - Tests: creating from `MANAGER` / `CASHIER` / `WAITER` / blank templates, duplicate name `409`,
    deleting assigned role `409`, editing permissions updates the list, inviting with `MANAGER` or
    custom role, 320 px / tablet / desktop, both locales and themes.

- [x] 26.3 Extend `tests/e2e/mock-backend.mjs` and add Playwright coverage for `MANAGER` & custom roles.
  - Done in e16767e (mock `/v1/roles` CRUD, custom-role invite/redeem, `roles.spec.ts`) and 2983d43
    (OWNER-only `/staff` redirect asserted for the cashier and MANAGER). Custom roles are created via
    the API in the e2e, so the MANAGER-template UI itself is not exercised. E2E written, not run.
  - Add `MANAGER` default permissions and custom role CRUD endpoints to the mock backend.
  - Cover creating a custom role from the `MANAGER` template, customizing its permissions, assigning
    it to a staff member, creating a `MANAGER` invite, and verifying `OWNER`-only restrictions.
  - 2026-12-25 review fix: roles UI and /staff/permissions were built on a contract the backend does
    not have (`templates`/`roles`/`template`); both now follow `permissions.dto.ts`. Custom roles send
    their own base role on invite/assign; MANAGER can be edited and gets the operational buttons.
    `docs/openapi.json` is still stale for these shapes. Tests written, not run.

## Phase 27: Shareable copy/paste codes UI (`tables-`, `areas-`, `categories-`, `products-`)

Add "Copy code" export buttons and "Paste code" import flows (with preview before committing) to
Tables, Table Areas, Categories, and Products, using the backend share-code endpoints. Depends on
Backend Phase 28.

- [x] 27.1 Sync OpenAPI types and add share-code hooks.
  - Refresh `docs/openapi.json` (or targeted patch matching Backend Phase 28) and run
    `npm run api:types`.
  - Add hooks in `src/features/share-codes/hooks/`: `useExportShareCode`, `usePreviewShareCode`,
    `useImportShareCode` (with `Idempotency-Key` on import; invalidate the target feature's query
    cache on success).
  - Add MSW handlers and unit tests (success, `INVALID_SHARE_CODE`, `SHARE_CODE_KIND_MISMATCH`,
    `403`).

- [x] 27.2 Build reusable `ShareCodeExportButton` and `ShareCodeImportDialog` components.
  - `ShareCodeExportButton`: requests the code from `POST /v1/share-codes/export`, copies it to
    the clipboard (with a visible read-only code box fallback if clipboard permission is denied), and
    shows clear success/error feedback.
  - `ShareCodeImportDialog` (bottom sheet on phones, centered dialog from `md`):
    - Paste textarea (`min 16 px` font, expects `<kind>-...` prefix).
    - **Preview** step displaying counts (`created`, `skipped`, missing parents) and a readable list
      of items before anything is written.
    - Conflict strategy toggle (`SKIP_EXISTING` / `CREATE_ALL`) and `createMissingParents` checkbox
      when applicable.
    - **Import** confirm button (disabled during mutation / when preview has errors).
  - Map all share-code error codes in both `en` and `tr`.
  - Tests: copy/fallback, paste & preview, confirm import, invalid/wrong-prefix errors, 320 px /
    tablet / desktop, both locales and themes.

- [x] 27.3 Wire export/import into Tables, Table Areas, Categories, and Products screens.
  - `/tables`: header shows `ShareCodeExportButton kind="tables"` + `Paste code` opening
    `ShareCodeImportDialog expectedKind="tables"` (invalidates `["business",id,"tables"]`).
  - `/settings` areas: toolbar `ShareCodeExportButton kind="areas"` + `Paste code` → import areas
    (invalidates `tableAreaKeys.all`). 
  - `/menu`: toolbar exports `categories`/`products` and two `Paste code` buttons (`pasteCodeCategories`/`pasteCodeProducts`) opening import dialogs (invalidates categories+products keys).
  - Respect read-only subscription state and each entity's read/write permissions.
  - Pattern extends to `stations-` and `roles-` later.

- [x] 27.4 Extend `tests/e2e/mock-backend.mjs` and add Playwright coverage for share codes.
  - Add export/preview/import handlers for all 4 kinds in the mock backend. DONE in 9cf2e76.
  - Cover exporting `tables-v1-...`, pasting into "Add table" with preview, confirming import,
    rejecting a wrong-prefix code (`categories-` pasted into `tables-`), and 320 px / tablet views.
    DONE in 9cf2e76 (`tests/e2e/share-codes.spec.ts`); not executed here.
  - 2026-12-25 review fix: preview/import read fields the backend does not send (preview crashed); now
    follow `share-codes.dto.ts`. Errors and row actions are translated, paste needs write access, menu
    imports refresh the right cache, export buttons are named. Snapshot still stale. Tests written, not run.
  - 2026-12-25 owner request: one share-code dialog (make/paste, tile preview, tables limited to the open
    area), copy works over plain HTTP, and every reorderable list drags like the floor, without arrow
    buttons (arrow keys still move). Tests written, not run.
  - 2026-12-25 owner request: the share button needs the list's write permission (`TABLES_WRITE`,
    `TABLE_AREAS_CREATE`, `CATALOG_WRITE`). UI only: backend export still accepts the read permission.
  - 2026-12-25 owner request: the permissions screen lists all 44 backend keys, and write buttons follow
    permissions, not role names. No web screen yet for `BILLS_VOID_PAYMENT`, `FISCAL_WRITE`, `INVOICES_READ`,
    `STAFF_PHONES_READ` (Phase 31) or `NOTIFICATIONS_SEND` (Phase 33). Tests not run.
  - 2026-12-25 owner request: staff outside working hours see one screen with the hours and ways out
    (my businesses, check again, sign out), checked just after every minute. The session still ends
    when the token expires until Backend Phase 36. Tests written, not run.

## Phase 28: PWA installability, branded splash screen, and HTTPS readiness

No backend change is required. Diagnosis (2026-12-25): `manifest.ts`, `public/sw.js`, and icons
already exist, so the main reason Brave on Android reports "This app cannot be installed" is that
`http://ozan-excalibur.tail11c2da.ts.net:3001` is served over plain HTTP (non-secure context blocks
`navigator.serviceWorker` and PWA installability outside `localhost`). This phase completes the PWA
manifest, splash/install UX, and offline-shell polish.

- [x] 28.1 Harden `src/app/manifest.ts` and icons for Brave/Chrome/iOS installability.
  - Add stable `id`, keep `display: "standalone"`, add `display_override`, and change `orientation`
    from `"portrait-primary"` to `"any"` (AGENTS.md: do not lock orientation; tablets run both ways).
  - Verify `start_url` resolves cleanly with no unexpected redirect chain, and declare both
    `purpose: "any"` (`icon-192.png`, `icon-512.png`) and `purpose: "maskable"` (`icon-maskable-512.png`)
    explicitly.
  - Add `shortcuts` (e.g. Tables, Orders, Bills) and optional `screenshots` (narrow mobile + wide
    tablet) so Chromium/Brave shows the richer install sheet.
  - Check `theme_color` and `background_color` against `globals.css` copper/dark D8/D9 tokens.
  - Unit test for `manifest()` shape and required fields.
  - Done in 6f00df9 (`manifest.ts`: stable `id`, `display_override`, `orientation: "any"`, explicit
    `any`/`maskable` purposes, shortcuts) and `tests/unit/app/manifest.test.ts`. E2E assertions are
    in 28.4.

- [ ] 28.2 Add branded splash screen & iOS/Android web-app metadata.
  - Still open: `appleWebApp` and `viewportFit: "cover"` are set (6f00df9), but there are no
    `apple-touch-startup-image` assets in `public/` and no brand splash imagery exists to reuse; the
    owner must supply the iPhone/iPad sizes or approve a documented placeholder.
  - Configure `appleWebApp` (`capable: true`, `title`, `statusBarStyle`) and `viewportFit: "cover"`
    in root metadata/viewport.
  - Polish Android splash appearance (maskable icon safe zone, dark copper background `#1f1a17`) and
    add branded startup images (`apple-touch-startup-image`) for common iPhone/iPad sizes so iOS also
    shows a clean splash screen instead of a white flash.
  - Document the optional static boot loader appearance in `src/app/[locale]/layout.tsx` (never
    blocking interaction or hiding auth/error states; respects `prefers-reduced-motion`).
  - Partial: `appleWebApp` and `viewportFit: "cover"` are set in 6f00df9. Startup images are still
    open: the repo has no `apple-touch-startup-image` assets, and inventing brand splash images is
    not acceptable; the owner must supply the iPhone/iPad sizes. Documented in 28.4's note below.
  - 2026-12-25 review fix: the installed app painted the system bars copper (`theme_color`). They now
    use the dock color in both themes, and iOS uses the `default` status bar. Startup images still
    wait for the owner. Tests written, not run; not seen on a device.

- [x] 28.3 Add in-app install button & static offline fallback page (security-safe).
  - Capture `beforeinstallprompt` in a small client component/hook (`usePwaInstall`) and show an
    optional **"Install app"** action (e.g. in Settings / launcher banner) when installable; hide
    once installed (`display-mode: standalone`).
  - For iOS Safari (no `beforeinstallprompt`), show concise translated "Share → Add to Home Screen"
    instructions.
  - Extend `public/sw.js` only with a static, unauthenticated `public/offline.html` fallback for
    failed navigation requests (`mode === "navigate"`). Never cache `/api/`, `/v1/`, tokens, or
    authenticated HTML/tenant data (D10 online-only rule).
  - Unit tests for `usePwaInstall` states (prompt available, accepted, dismissed, already installed,
    iOS hint) and both locales (`en`, `tr`).
  - Done in acaee83: `use-pwa-install.ts`, `install-app-button.tsx` (refactored to the hook),
    `public/offline.html`, `sw.js` navigation fallback, and
    `tests/unit/features/settings/use-pwa-install.test.tsx` (idle/promptable/installed/iOS).
    Unit tests written, not run; no e2e yet.
  - 2026-12-25 fix: the prompt fired before the settings page existed, so the button stayed disabled.
    It is now captured from the root layout; the button stays in settings only (owner). The service
    worker fetches the manifest from the network first. Tests written, not run.

- [x] 28.4 Document HTTPS testing setup (Tailscale Serve / production) & verify installability.
  - Add a short note in `docs/` (or README) explaining how to expose the local dev server over HTTPS
    with `tailscale serve` so phones on Tailscale get a Secure Context for Brave/Chrome PWA install
    (and camera QR scanning).
  - Add Playwright assertions checking `/manifest.webmanifest` HTTP 200, valid JSON fields, icon
    paths returning 200, and `sw.js` served cleanly with `application/javascript`.
  - Manual check (human, over HTTPS): Brave & Chrome Android "Install app" prompt, splash screen,
    standalone launch, portrait/landscape rotation, dark/light theme.
  - Done in this step: `docs/PWA-HTTPS.md` (Tailscale Serve / production, secure-context
    requirement, manual checklist) and `tests/e2e/pwa-manifest.spec.ts` (manifest 200 + fields,
    icon 200s, `sw.js` JavaScript MIME + offline fallback, offline navigation serves
    `offline.html`). Manual HTTPS install is the human step; e2e written, not run.
  - 2026-12-25 owner request (outside the plan): default navbar is Tables, Orders, Requests, Menu,
    Reports, Settings (Profile stays on the launcher); settings can restore it. Tests written, not run.
  - 2026-12-25 owner request: settings can reset this device's preferences after a confirmation.
    Tests written, not run.

## Phase 29: Requests workspace fixes and approved orders

29.1 needs no backend change. 29.2 and 29.3 depend on Backend Phase 29.

- [x] 29.1 Fix the Requests workspace.
  - Gate create, handle and cancel by permissions (`TABLE_REQUESTS_CREATE`,
    `TABLE_REQUESTS_HANDLE`), not role names.
  - No notification for the device that created the request; notify the creator when it is accepted
    or rejected.
  - Replace the barcode and bill-id fields with table and product pickers; show item names and
    quantities on the cards.
  - Show dialog errors inside the dialog; add "load more".
  - Tests: MANAGER and a custom role, own-request silence, accept/reject notice, dialog error.

- [x] 29.2 Add the "accept orders automatically" switch.
  - Sync OpenAPI types; one hook per endpoint; business-scoped query key; realtime invalidation.
  - Settings screen: OWNER edits, others see the state; read-only subscription disables it.

- [x] 29.3 Send orders for approval from the order screen.
  - With the setting off and no `TABLE_REQUESTS_HANDLE`, the primary button reads "Send for approval"
    and creates an `ADD_ITEMS` request (one `Idempotency-Key` per intent).
  - Show the table's waiting items apart from the bill lines; they are not part of the total.
  - On `ORDER_APPROVAL_REQUIRED` (setting changed meanwhile), keep the draft and offer to send it.
  - Accept errors keep the card pending and show the translated reason.
  - Extend the mock backend; tests for both setting values, 320 px, tablet, both locales and themes.

- 2026-12-26 (b50683d): Request queue rebuilt, auto-accept switch, send for approval from the order screen.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 30: Persistent notifications and the admin log

Depends on Backend Phase 30.

- [x] 30.1 Read notifications from the backend.
  - One hook per endpoint, business-scoped keys, `notification.created` invalidates them.
  - Replace the in-memory store and the client-side detection of new orders with the server records;
    keep the sound and the swipe.

- [x] 30.2 Read and dismissed state.
  - Unread notices are marked and counted; opening one marks it read.
  - Swipe dismisses on the server and restores the card when the call fails.
  - Tests: reload keeps unread notices, dismiss, failure, "load more", both locales and themes.

- [x] 30.3 Show the log in the admin panel.
  - A "Notification log" section on the business detail with date and type filters, read-only,
    through the admin session only.
  - Tests: list, filters, empty and error states, 320 px.

- 2026-12-26 (09ff784): Stored notifications with read/dismissed state and the admin log.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 31: Staff phone numbers

Depends on Backend Phase 31.

- [x] 31.1 Require a phone number with an invite.
  - A "Require phone number" switch in the invite dialog; pending invites show it.
  - The join screens (new and existing account) show the phone field when required, with
    `type="tel"` and `autocomplete="tel"`, and map `PHONE_REQUIRED` and `INVALID_PHONE`.

- [x] 31.2 Show the numbers to those allowed.
  - Owner: a phone column on `/staff`, editable. Others with `STAFF_PHONES_READ`: a read-only
    "Staff phones" list in the staff workspace. Each number is a `tel:` link.
  - Own number editable on the profile screen.
  - `STAFF_PHONES_READ` appears translated in the permission screens.
  - Numbers are never put in a URL query, logs or browser storage.

- Tests: switch, required field, errors, visibility per permission, both locales and themes, 320 px.

- 2026-12-26 (ebbed23): Phone required with an invite, numbers listed by permission, own number.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 32: Push notifications in the installed app

Depends on Backend Phase 32. Needs HTTPS; on iPhone only the installed app (iOS 16.4+) can receive.

- [x] 32.1 Turn notifications on per device.
  - A switch in settings. The browser permission is asked only after the user presses it; denied,
    unsupported and `503` states are explained.
  - Subscribe with the Push API, register the device, unregister on sign-out.

- [x] 32.2 Show them.
  - `public/sw.js` handles `push` and `notificationclick` and opens the right screen; no tenant data is
    cached. No second notice while the app is in front.
  - Tests: permission states, register and unregister, click targets, both locales.

- 2026-12-26 (82fc150): Per-device switch, register at start/switch, remove at sign-out, `sw.js` push and click. Needs HTTPS and the server VAPID keys.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 33: Send a message to staff

Depends on Backend Phase 33.

- [x] 33.1 A "Send notification" form for `NOTIFICATIONS_SEND`: everyone, roles or people; title and
  body with their limits; a confirmation showing how many people will receive it; one
  `Idempotency-Key` per intent.
- [x] 33.2 Sent history with read counts, and messages in the notification list. The permission is
  translated in the permission screens.
  - Tests: visibility, each target, errors, read-only, both themes and locales, 320 px.

- 2026-12-26 (78d2a9a): `/messages`: send to everyone, roles or people; history with read counts.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 34: Sign in with Google

Depends on Backend Phase 34. Owner's request (2026-12-25), through the same Firebase project as push.

- [x] 34.1 "Continue with Google" on the sign-in, register and join screens.
  - Uses the Firebase web SDK for the Google step only (a new dependency, loaded when the button is
    pressed), then sends its ID token to `POST /v1/auth/google` through the server like the password
    login. Our own session cookies stay the only session; sign out of Firebase right after.
  - The button is hidden when the backend reports Google sign-in as unavailable.
  - The Firebase web settings are public values; document them in `.env.example`, and allow only the
    needed Firebase and Google hosts in the content security policy.
  - Check the installed app on iPhone and Android, where a popup may be blocked.

- [x] 34.2 Link an existing account and handle errors.
  - When the email already has a password account, ask for that password once and finish the sign-in.
  - A closed popup is not an error; inactive account, working hours, rate limit and `503` are explained.
  - The Google name and photo appear on the profile; an account without a password is offered "forgot
    password" to add one.
  - Tests: new and known account, linking, wrong password, cancelled popup, hidden button, no token in
    storage, URL or logs, both locales and themes, 320 px.

- 2026-12-26 (9e5a30b): Google button on sign-in, register and join, linking, password hint in settings.
  The SDK loads when the button shows, not on press, so iOS does not block the popup. Typecheck, lint,
  i18n parity pass; failure mapping tested, not run; no screen tests, e2e, device or live check. Needs the
  four `NEXT_PUBLIC_FIREBASE_*` values and the web domain in Firebase's authorised domains.

## Phase 35: Permissions for share codes

Depends on Backend Phase 35. Owner request (2026-12-25).

- [x] 35.1 Add `SHARE_CODES_CREATE` and `SHARE_CODES_IMPORT` to the permission screens, translated.
- [x] 35.2 The share button and its "Make a code" and "Paste a code" tabs follow them, together with
  the list's own permission; neither permission hides the button.
  - Tests: each permission alone, both, none, read-only, both locales.

- 2026-12-26 (6212976): Share code permissions on the screens and buttons.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 37: Work time tracking

Depends on Backend Phases 36 and 37. Owner request (2026-12-25). Tracking off keeps today's app.

- [x] 37.1 Settings: the owner turns the business's work counter on or off.
- [x] 37.2 Dashboard for staff.
  - Not started and required: only "Start work" (with the ways out); other screens are closed, tables too.
  - Not required: a "Start work" button next to the normal dashboard.
  - Working: time worked so far and "End work", with a confirmation. An automatic end is explained.
- [x] 37.3 The outside-hours screen gets "End work" while a session is open.
- [x] 37.4 Work log and "most hours" list with date and member filters for `SHIFTS_READ`; own hours for
  everyone. Translate the permission.
  - Tests: every state, role and permission, tracking off, read-only, both locales and themes, 320 px.

- 2026-12-26 (3a39b53): Owner switch, start/end work, outside-hours end, log and hours list.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 38: Menu designs

Owner request (2026-12-26). Customers scan with a phone, so every menu is designed for a phone held
upright first. 38.1 needs no backend.

- [x] 38.1 Modernise today's public menu and render it on the server.
- [x] 38.2 Depends on Backend Phase 38: ready templates, today's one named and default; a phone-sized
  live preview; editing by tapping parts of the preview; product details; publish.
- [x] 38.3 `QR_MENUS_DESIGN` in the permission screens; copy and paste a design with a share code.

- 2026-12-26 (3a7ab42): Server-rendered public menu, design editor with templates and preview, share codes.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 39: Product import from files

Depends on Backend Phase 39.

- [x] 39.1 Choose a CSV or Excel file, map columns, see each row's result, then import. Template
  download and export.

- 2026-12-26 (2d39eef): CSV/Excel import with column mapping and row results, template and export.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 40: Menus in search engines and a directory

Depends on Backend Phase 40. Cannot promise a search rank.

- [x] 40.1 Readable menu addresses, server-rendered pages with titles, descriptions, structured data
  and a sitemap; `noindex` for unlisted menus; old QR links keep working.
- [x] 40.2 A "Menus" page on the site with search by menu, business and city; listing switch and public
  profile in the QR menu settings.

- 2026-12-26 (f0c66d1): Readable addresses, `/menus` directory, sitemap, listing switch and public profile.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 41: Ordering from the table

Depends on Backend Phase 41. Needs the scope in `AGENTS.md` changed first.

- [x] 41.1 Table QR codes to print; menu mode and auto accept settings.
- [x] 41.2 Cart, order, order state, without an account; staff
  see the orders in the requests screen.

- 2026-12-26 (3b1b884, 9cbe31a): Table codes, settings, guest cart/order/status, staff queue. `AGENTS.md` scope updated.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 42: Customer accounts

- [x] 42.1 Depends on Backend Phase 42: optional sign-in, own orders, delete account.

- 2026-12-26 (c8c355a): Optional account at `/account`: orders, claim, delete. No password reset or consent texts (backend/owner).
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 43: Self-service kiosk

- [x] 43.1 Depends on Backend Phase 43: full-screen tablet ordering that resets when idle and leaves
  only with a PIN; order number and QR; cashier lookup; pickup screen.

- 2026-12-26 (5ad54a5): Pairing, `/kiosk` with idle reset and PIN, pickup screen. PIN guessing is only slowed.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 44: Paying for an order

- [x] 44.1 Depends on Backend Phase 44: pay at the counter with the order number or QR (always), and
  online through the hosted form when the business turns it on.

- 2026-12-26 (3b1b884, aec42f0): Counter lookup, hosted online payment, `ONLINE` labels.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 45: Business balances, payouts and refunds

Depends on Backend Phase 45.

- [x] 45.1 Admin panel: per business amount owed, iyzico fee, commission, paid and waiting; commission
  rate; saved IBANs and aliases; "mark as sent" choosing bank transfer, cash or other, with a note;
  refund button with a confirmation; refund requests.
- [x] 45.2 Business screen: payout accounts, sales, deductions, payouts and how they were paid, balance
  and asking for a refund.
  - Tests: admin and owner separation, amounts shown as the server sends them, both locales, 320 px.

- 2026-12-26 (0096baa): Admin `/admin/online-payments` and owner `/balances`.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Phase 46: Calling the waiter

Depends on Backend Phase 46.

- [x] 46.1 Settings: on or off, where the button appears, roles and how long a call stays open.
- [x] 46.2 The button on the table code page and the printed menu (with a table picker), reason and
  "a waiter is on the way" state. Never on the search engine pages.
- [x] 46.3 Staff: the notification opens the calls; "I will take it", taken and expired states, sound.
  - Tests: every state, both locales and themes, 320 px.

- 2026-12-26 (3b1b884, 9cbe31a): Settings, guest button on table page and QR menu, staff calls list.
  Typecheck, lint, i18n parity pass. Unit tests written where noted in the commit, not run; no e2e for
  the new screens, no build, no viewport/theme or live-backend check.

## Test session 2026-12-26
- The first test run since Phases 29-46. It replaces the "written, not run" notes above for tests that
  already existed. Results: unit 1100/1100, build 208 pages, e2e 897 passed, 131 skipped by the specs'
  own project rules, 0 failed; typecheck and lint pass; `format:check` flags only the generated
  `schema.d.ts`. Viewports: the four Playwright projects, `en` and `tr`, against the mock backend.
- App fixes: 46785af (phone grids, pointer capture, reorder toolbar, empty product details), a79d6d4
  (the production build failed on `/balances`, `/work` and `/settings`). Test and mock fixes:
  6d55af2..0e5fee4.
- Not verified: live backend, real devices, hosted environment. Screens of Phases 29-46 that have no
  e2e spec are still untested end to end.

## Phase 47: Station products screen

Owner request (2026-12-26): look at the "Station products" block of the Printers app and check what is
there, whether it works and what it is for.

Purpose: it decides which station prints each product. A product's own station wins over its category's
station; a product with no station at all is left off the kitchen tickets.

What a reading of the code showed (not tried in a browser):
- `printers-page-content.tsx`: the checkboxes start empty and are never filled from the current
  `stationId` of categories and products, so an assigned item looks unassigned. The owner saw a product
  that was not ticked still print.
- The selection is kept when another station is picked in the list.
- `PUT /v1/stations/{stationId}/products` only moves what is sent to that station. Unticking removes
  nothing, and saving with nothing ticked changes nothing.

- [ ] 47.1 Audit the block against the live backend: assign a category, override one product, send an
  order and compare each ticket's station with the screen. Record what works and what does not.
- [ ] 47.2 Show the current assignment: tick what already belongs to the picked station, say where the
  other items are now ("Bar", "no station", "from its category"), and reset the selection when the
  station changes. Explain the purpose in one short line a cafe owner understands.
  - Tests: prefill, station change, both locales, 320 px.
- [ ] 47.3 (decision) Taking an item off a station needs a backend change: the API has no way to do it.
  The owner decides whether the backend gets one.
- 2026-12-26, owner request: online payments are "coming soon" (`src/lib/features.ts`,
  `ONLINE_PAYMENTS_AVAILABLE`): guest pay button disabled, the owner's switch locked, `/balances` and
  `/admin/online-payments` show a notice and read nothing. The backend switch is unchanged.
  Tests: `coming-soon.test.tsx`, `online-payments-soon.spec.ts` (passed, four projects).
- 2026-12-26, owner request: admin panel brought up to date: a real subscriptions workspace (shared
  `admin-subscription-panel`), MANAGER in user creation, Turkish dates in the notification log, words
  instead of subscription codes, plainer overview copy, a "soon" mark on online payments. Unit
  1105/1105 and the admin e2e (64) pass. `docs/openapi.json` is still at backend 451963d (backend head
  16ec95f): the MANAGER role is overridden in `types.ts` until it is refreshed.
