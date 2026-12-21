# AGENTS.md

## Project
Web client for a multi-tenant, subscription-based POS (order and bill tracking) SaaS for cafes.
One Next.js project serves four surfaces:

1. **Marketing site** (public, SEO, sales): home, features, pricing, contact, sign-up/sign-in entry.
2. **POS app** (authenticated): dashboard launcher, tables, bills, menu, stock, QR menus, reports,
   staff, profile, settings, subscription and payment.
3. **Admin panel** (separate administrator accounts): business lifecycle, subscriptions, users,
   protected design references.
4. **Public customer pages** (unauthenticated, no shell): the live QR menu. The first customer-facing
   surface; customer ordering is out of scope until the backend enables it.

The web client only consumes the backend API. It never owns business rules, prices, VAT, roles,
stock, receipt numbers or payment state.

## Locations
- This repo (web): `C:\Users\ozanp\Desktop\POSWeb` — GitHub: https://github.com/ozandmrcn/POSWeb
- Backend repo: `C:\Users\ozanp\Desktop\POSBackend` (NestJS, PostgreSQL, RabbitMQ or monolith mode).
- The backend is the source of truth for every API contract. Read these files there before
  touching any feature that calls the API:
  - `README.md` (API map, access levels, auth, data model)
  - `PLAN.md` (what is implemented, verified and unverified)
  - `AGENTS.md` (backend rules and scope)
  - `docs\API-CONVENTIONS.md` (response/error shapes, pagination, concurrency, money)
  - `docs\CLIENT-PRINTING.md` (receipts, fiscal results, browser/bridge printing)
  - `docs\PHASE13-DESIGN.md` and `docs\PHASE15-DESIGN.md` (receipts/fiscal, stock and QR menus)
  - the Swagger JSON served by the running backend (`/docs` outside production) is the contract.
- Web docs to read before the matching work:
  - `docs/DECISIONS.md` (recorded decisions D1 onward; a decision named in an item must be recorded here)
  - `docs/ARCHITECTURE.md` (session boundaries, data flow, money, responsive rules)
  - `docs/POS-OPERATING-SYSTEM-DESIGN.md` (before changing any authenticated POS screen)
  - `docs/ROLE-AWARE-POS-ROADMAP.md` (before role, launcher or dashboard work)
  - `docs/openapi.json`, `docs/openapi.README.md`, `docs/API-ENDPOINT-COVERAGE.md` and, once it
    exists, `docs/BACKEND-PARITY-MATRIX.md` (what the UI covers and what it does not)
- Never edit the backend from this repo. If the API is missing something or contradicts its docs,
  stop and report it; the owner decides whether the backend changes.

## Before every task
1. Read `PLAN.md` and find the first unchecked item, unless the user names another. Skip items marked
   `(human)`, postponed items, and items blocked by a decision that is not yet recorded.
2. Audit first. Read the existing code related to the item. Do not assume files, components or APIs
   exist, and do not rebuild what already exists: record what is already done and build only the real gap.
3. For API work, re-read the relevant backend README/Swagger section and `docs/openapi.json`. Do not
   write calls from memory. If the OpenAPI snapshot is older than the backend commit, say so.
4. If the item names an owner decision (a `Dnn`) that is not recorded in `docs/DECISIONS.md`, or needs
   a new dependency, stop and ask.
5. State a short plan (files to change, tests to add, viewports to verify), then implement.
6. Running unattended (overnight supervisor) and no one can answer: do not guess. Write the blocker in
   the item's PLAN note, leave the item unticked, and stop.

## Rules you must never break
- Do ONE `PLAN.md` item per task, then stop and report (the owner may approve an exception in the task).
- Never delete, skip or weaken a test to make it pass.
- Never commit secrets. Keep `.env.example` up to date.
- Never trust or send `tenantId`, role, price or payment status as client authority. The backend
  derives them from the verified token. The only business id the client may send is the optional
  `businessId` on billing checkout/cancel, and the backend proves ownership.
- Never grant UI access from the payment redirect alone. Access comes only from backend state
  (`GET /v1/auth/me`, `GET /v1/businesses/{id}`).
- Never compute or enforce business rules as authority on the client: totals, VAT, discount caps,
  payment balances, change, stock quantities, receipt numbers, access levels. Client checks (for example
  a barcode check digit or a character limit) are UX hints only; the UI shows the server's answer.
- Never store tokens in `localStorage`/`sessionStorage`, never put them in URLs, never log them.
- Never store, log or put in a URL: card data, buyer identity or tax numbers (invoice forms), or the
  one-time password the admin panel shows after creating a user.
- Never mix user and admin sessions. They are separate token types and must never share storage,
  cookies, clients or code paths that could confuse them.
- Never print automatically. Receipt printing is always an explicit user action, after payment.
- Never write UI copy that claims tax, fiscal or legal compliance. Show the backend's wording and
  recorded results only. VAT rates are backend data; the seeded 10% default is a placeholder.
- Public pages never start a session restore and never call authenticated endpoints.
- Server data lives only in TanStack Query. Client-only state stays small and never holds tokens or
  tenant data (see Stack).
- Components never call fetch or the API client directly; every endpoint has one custom hook in
  `features/<area>/hooks`.
- Ask before adding a dependency not listed in the Stack section.
- If a requirement is unclear or contradicts this file or the backend docs, ask. Do not guess.
- Do not claim something works unless you ran it. Report what you could not run.
- Do not edit this file unless the task says so. If it has drifted from the code, report the drift.
- Leave no finished work uncommitted: every completed step ends with its own commit.

## Git workflow
- All code, identifiers, comments, tests, docs and commit messages are in English. Only the
  translation files hold Turkish text.
- Commit at the end of every completed step (one `PLAN.md` item, or one self-contained change).
- Keep commits small and focused. Use Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`,
  `test:`, `refactor:`, `ci:`, `build:`, `style:`.
- Stage files explicitly and review `git diff --cached` before committing. Never commit `.env*`
  (except `.env.example`), keys, tokens or dumps.
- Run the pre-commit checks (see Commands). If a check could not be run, report it.
- Work on the branch you were given. Never rewrite history or force-push `main`; add a new commit.

## Scope
- Frontend only. No server business logic beyond thin Next.js route handlers for auth cookies and
  safe proxying (see Authentication).
- Payments are only for the SaaS subscription, via the backend's iyzico **sandbox** Checkout Form.
  Never collect card data in our own fields. Never build live charging.
- The web client may expose the backend's optional features: stock tracking and its ledger, product
  barcodes, immutable non-fiscal receipt snapshots, fiscal-result recording, the asynchronous
  e-Document invoice request queue, named QR menus and the public live menu. It never owns the rules
  behind them and never controls physical hardware. Printing is browser or bridge printing triggered
  by the user.
- Out of scope: cafe-customer payment processing, live card charging, physical cash-register (ÖKC)
  integration and printer drivers, warehouse automation, and customer ordering through the QR menu.
- Optional backend providers (image storage, mail, AI image generation, fiscal adapter, e-Document
  integrator) may be disabled and answer `503 FEATURE_DISABLED`. The UI must degrade gracefully: hide
  or disable that feature with a clear message, never break the rest of the screen. Features blocked
  on hardware or an integrator are built and tested against mocks and the `503` state; never claim
  they work live.

Product strategy (`docs/DECISIONS.md` D10): one product serves all roles (waiter, cashier, owner,
customer) on all platforms (web, Android, others). All business logic lives in the backend; the web
client is online-only; offline support is a mobile-app local queue that syncs when online; the
backend only needs replay-safe (idempotent) APIs.

## Stack
Next.js 16 (App Router, Cache Components), React 19, TypeScript (strict), npm, Node 26 (`.nvmrc`),
Tailwind CSS 4, shadcn/ui (Base UI, `base-nova` style), `next-intl` (`en` and `tr`), TanStack Query,
react-hook-form + zod, `openapi-typescript` (types generated from the backend Swagger JSON),
`socket.io-client`, Vitest + Testing Library + jsdom, MSW, Playwright, ESLint, Prettier, GitHub
Actions (CI only), Vercel (hosting and CD through its Git integration).
- Client-only state: React state, URL state, or the framework-free session managers bound with
  `useSyncExternalStore` (D11). Zustand is not installed; ask before adding it or any other store.
- The Next.js version is newer than what you know; read the current docs before using any API.
- There is no separate `deploy.yml`; Vercel deploys. CI must be green before merge.

## Structure (single Next.js project, route groups)
    src/app/[locale]/(marketing)/   public sales pages and auth entry pages
    src/app/[locale]/(app)/         authenticated POS app
    src/app/[locale]/(admin)/       admin panel (noindex, separate login, design references)
    src/app/[locale]/(public)/      unauthenticated customer pages, no shell (QR menu)
    src/app/[locale]/payment/       payment return page (`/{locale}/payment`)
    src/app/api/                    thin route handlers (user and admin auth cookies only)
    src/proxy.ts                    locale routing (Next.js 16 replacement for middleware)
    src/components/ui/              shadcn/ui primitives
    src/components/                 shared components (layout shells, lists, forms, money, images)
    src/features/<area>/            feature code: components, hooks, schemas, api calls
    src/features/<area>/hooks/      one custom hook per backend endpoint
    src/features/<area>/keys.ts     query key factory (always includes the business slot)
    src/lib/api/                    generated types, typed fetch client, error mapping
    src/lib/session/                framework-free user and admin SessionManagers
    src/lib/auth/                   route-handler helpers (cookies, same-origin check)
    src/lib/                        utilities (money, dates, env, theme)
    src/i18n/                       routing, request config, locale detection
    messages/en.json, messages/tr.json
    tests/unit/                     Vitest and component tests, MSW handlers in tests/unit/api
    tests/e2e/                      Playwright specs and the mock backend (mock-backend.mjs)
    docs/                           decisions, architecture, design briefs, OpenAPI snapshot
Keep the groups splittable: marketing and public code never import from `(app)` or `(admin)`, so the
app can move to its own subdomain/project later. If the real tree differs from this list, trust the
code and report the drift.

## Dimensions and responsive design (most important UI rule)
Design identity: follow the approved D8 identity (copper palette) and the tokens in `globals.css`;
never hard-code colors, use semantic tokens.
The product is **mobile first** and must be fully usable on **tablets**. The POS runs on phones and
tablets at the counter, often one-handed, in portrait and landscape.

### Theme
Dark is the default theme (D9); light and system are supported. The choice lives in the `theme`
cookie and is applied before first paint by the inline head script. Every new surface must be
checked in both themes for contrast and must not rely on a color that exists in only one.

### POS operating-system product direction
The authenticated app is not a generic analytics dashboard. Treat it as the operating system of the
cafe: when a user opens it, they should feel that they have entered the cafe's own operating
environment, with a stable shell, a clear workspace, and purpose-built tools.

- The dashboard is the launcher and home of the POS operating system, not a placeholder card grid:
  application cards, system context, recent apps and a persistent dock.
- The app shell is the system chrome. Navigation is a stable core dock on phones and the matching
  persistent rail/sidebar on larger screens; feature-specific tabs stay inside each app workspace.
  Do not reintroduce a generic SaaS header on tool screens. Optional applications (Stock, QR Menus)
  and local settings are filtered by backend role.
- Every major screen has its own job and visual emphasis while sharing the same system language:
  dashboard = launcher; tables = live floor map; bills = transaction workspace; menu = catalog
  studio; stock = inventory ledger; QR menus = customer menu publishing; reports = business
  intelligence; staff = people hub; profile/settings = identity and configuration; subscription =
  account and access center. Do not clone one generic page layout for every route.
- Use progressive disclosure. The first view answers "what needs attention now?" and exposes the
  primary next action; secondary detail lives in panels, drawers or dedicated workspaces.
- Inspiration may come from the supplied Menulux page and screenshot (strong card hierarchy,
  product-specific surfaces, clear calls to action), but do not copy their branding, text,
  illustrations or layout one-for-one.
- Motion is part of the product language: short, purposeful entrance, state-change and panel
  transitions. Never animate critical content in a way that delays work, causes layout shift or hides
  a state. Every animation respects `prefers-reduced-motion: reduce`.
- Tablet is a first-class operating surface, not a scaled phone: tablet portrait is a focused two-pane
  workspace; tablet landscape uses the three-pane POS rhythm where the feature supports it; desktop
  adds density and a labelled sidebar without changing the mental model.
- Use honest data states. Preview data must be clearly labelled and must not look like backend truth.
  When an endpoint is connected, server data wins; loading, empty, read-only, feature-disabled and
  error states belong to the same designed surface.
- If a new screen does not fit `docs/POS-OPERATING-SYSTEM-DESIGN.md`, document its role and unique
  interaction model there before coding.

### Mobile first means
- Base styles (no prefix) are the phone layout. Larger screens are added with `sm:`/`md:`/`lg:`
  and so on, never the other way round.
- The smallest supported viewport is **320 px wide**. At 320 px nothing may scroll horizontally,
  overflow, overlap or be cut off.

### Breakpoints (Tailwind defaults; do not invent new ones without asking)
| Token | Min width | Typical devices | POS layout |
|---|---|---|---|
| base | 0 | phones (320–639) | one column, bottom dock, full-screen sheets |
| `sm` | 640 | large phones landscape, small tablets | one column, wider cards, two-up grids |
| `md` | 768 | tablets portrait (768, 810, 820) | two panes (list + detail), side rail navigation |
| `lg` | 1024 | tablets landscape (1024, 1180, 1194), small laptops | three panes (tables / bill / menu), side rail |
| `xl` | 1280 | laptops, desktop | full sidebar, denser tables |
| `2xl` | 1536 | large desktop | same as `xl`, content max-width applies |

### Mandatory verification viewports (CSS px, W x H)
Every UI item is checked at all of these, in the browser or Playwright, before it is done:
- 320x568 (smallest), 360x640 (small Android), 375x667 (iPhone SE), 390x844 (modern iPhone),
  430x932 (large phone)
- 768x1024 and 820x1180 (tablet portrait), 1024x768 and 1180x820 (tablet landscape)
- 1280x800 and 1440x900 (laptop/desktop)
Also check rotation (portrait to landscape) on the POS screens and 200% browser zoom. The Playwright
projects cover four of these viewports; the report must say which viewports were actually run.

### Rules
- **Touch targets:** at least 44x44 CSS px for every interactive element, 48 px for primary POS
  actions (add item, close bill, pay). Keep at least 8 px between adjacent targets.
- **Spacing and sizing:** 4 px base grid. Use `rem` for type and spacing; avoid fixed pixel widths and
  heights for containers. Prefer fluid layouts (flex, grid, `min-w-0`, `max-w-*`, `clamp()`).
- **Type:** body text at least 16 px. Form inputs are at least 16 px, otherwise iOS Safari zooms on
  focus. Reading text stays around 45–75 characters per line (`max-w-prose`).
- **Viewport units:** use `dvh`/`svh`, not `vh`. Set `viewport-fit=cover` and respect
  `env(safe-area-inset-*)` for fixed bars (dock, sticky action bars).
- **Never block zoom:** no `maximum-scale=1` or `user-scalable=no`.
- **Navigation:** primary actions sit in the thumb zone (bottom) on phones. Keyboard open must not hide
  the focused input or the primary action.
- **Tables and data:** wide tables never force horizontal page scroll. On phones render rows as
  cards or use a deliberate, labelled scroll container; from `md` show real tables.
- **Dialogs and menus:** bottom sheets on phones; centered dialogs from `md`.
- **Hover and pointer:** hover-only affordances are forbidden. Style hover only inside
  `@media (hover: hover)`. Use `pointer: coarse` to enlarge targets on touch devices.
- **Orientation:** layouts work in both orientations; do not lock orientation.
- **Content stability:** reserve space for images and async content (aspect ratio, skeletons).
  Product images may be missing (`imageUrl` null) and library images may answer 404: always design the
  placeholder.
- **Long text:** Turkish strings are often longer than English. Design for ~40% growth.
- **Performance on phones:** keep the initial JS small on marketing and public pages, lazy-load heavy
  admin and chart code, optimize images with `next/image`. Do not ship the admin panel to POS users.
- **Accessibility:** WCAG 2.2 AA target: contrast, visible focus, labels on every control, semantic
  landmarks, skip links, `prefers-reduced-motion` respected.

## Internationalization (en and tr)
- Locales: `en` and `tr`, routes always prefixed (`/en/...`, `/tr/...`). Default locale order: prefix,
  saved choice (cookie), browser `Accept-Language`, hosting country hint (Turkey means `tr`), then `en`.
  The user can always switch manually and the choice is remembered.
- Paths the backend or printed material builds without a locale (`/payment?status=...` after the iyzico
  redirect, `/qr-menu/{id}` in printed QR codes) must redirect to a locale with the path, id and query
  string intact. These paths never change once published; pin them with tests.
- No hard-coded user-facing strings in components. Every string lives in `messages/en.json` and
  `messages/tr.json` with identical keys. Missing keys fail CI (`npm run i18n:check`).
- Use ICU plurals and locale-aware dates and numbers. Money is always shown with `Intl.NumberFormat`
  in the **currency the API returns** (TRY today). Do not convert or localize the currency itself.
- Backend error `code` values map to translated messages in one place. Never show raw backend
  messages to users.
- Set `<html lang>` and `hreflang` alternates on marketing pages.

## Authentication and sessions
- Backend rules to respect: short-lived access token, rotating refresh token (save the new pair on
  every refresh), user and admin tokens are not interchangeable, an account with no business gets a
  claim-less token (`activeBusinessId: null`).
- Implemented model (`docs/ARCHITECTURE.md`, D2, D11): the refresh token lives in an httpOnly cookie
  set by thin route handlers (`pos_user_refresh_token` under `/api/auth`, `pos_admin_refresh_token`
  under `/api/admin/auth`, `SameSite=Lax`, `Secure` in production) and is never returned in a JSON body.
  The access token lives in memory only, in the framework-free `SessionManager`. Refresh is
  single-flight in a tab and serialized across tabs. On a `401`, safe requests and mutations carrying
  an `Idempotency-Key` or `If-Match` are replayed exactly once after a refresh; other mutations are
  never replayed automatically; a second `401` ends the session.
- The WebSocket authenticates with the access token in the Socket.IO **auth payload** only; the
  backend rejects tokens in the query string.
- Handle the states explicitly: restoring, signed out, signed in without a business (create one
  first), signed in with a business, business switching, and session expiry.
- The login owner/staff choice is local UX only and is never sent as authority. After login, routing
  comes from `GET /v1/auth/me` and the active membership. The role and access matrix lives in one place;
  do not duplicate it in components.
- The active business is authoritative in the backend session and access-token claims. With multiple
  memberships, show an explicit workspace chooser; never infer a cafe from the browser, URL, device or
  a client-controlled tenant id. After create/switch, adopt the returned access token and clear all
  tenant-scoped Query and client state before rendering the new workspace. One browser profile has one
  active business at a time.
- Admin login has its own page, its own session handling and `noindex`.

## Backend contract rules the UI must follow
### General
- Money is integer kurus. Never use floating point for money; format only at display time. Convert
  lira text and percentages to integers without float errors.
- List endpoints use cursor pagination; build lists with infinite loading or "load more".
- Access levels come from backend state: `FULL`, `READ_ONLY`, `NONE` (mapped in one place from the
  documented business status). In `READ_ONLY` show the banner, keep reads working and disable or hide
  every write; handle `403 ACCESS_READ_ONLY` gracefully anyway. With `NONE` route the owner to the
  subscription screen.
- Roles: OWNER, CASHIER, WAITER. Hide what a role cannot do, but never rely on hiding: always handle
  `403`. A user may be OWNER in one business and CASHIER in another; the active membership decides.
  Confirm each action's role matrix in Swagger; do not guess it.
- Stable error codes (for example `ACCESS_READ_ONLY`, `FEATURE_DISABLED`, `VERSION_CONFLICT`,
  `IDEMPOTENCY_KEY_REUSED`, `PRODUCT_INACTIVE`, `STOCK_TRACKING_DISABLED`, `PAYMENT_EXCEEDS_REMAINING`,
  `BILL_NOT_FULLY_PAID`, `IMAGE_TOO_LARGE`, `UNSUPPORTED_IMAGE_TYPE`, `EMPTY_IMAGE_FILE`,
  `INVALID_IMAGE_FILE`, `IMAGE_GENERATION_LIMIT_EXCEEDED`) map to translated messages. The full list is
  in the OpenAPI snapshot and `docs/API-CONVENTIONS.md`; a new code is mapped in the same change.
- Idempotency: create one `Idempotency-Key` (UUID) per user intent and reuse it on retry, never per
  click. It is required for bill close/cancel, discounts, payments and voids, receipts, fiscal records,
  invoices and checkout start; the backend replays it for 24 hours, and the same key with a different
  body answers `422 IDEMPOTENCY_KEY_REUSED`.

### Bills and payments
- Bill mutations send `If-Match` with the rendered bill `version`. On `409 VERSION_CONFLICT` refresh
  the bill from the returned payload and let the user decide. Optimistic UI never invents totals.
- A bill has a `billType` (`DINE_IN`, `TAKEAWAY`, `COUNTER`); counter and takeaway bills have no table.
- Payment parts: `CASH`, `CARD`, `MEAL_VOUCHER`, `OTHER`. The backend only records how the customer
  paid. Never collect a card number; the optional terminal reference is at most 32 characters of
  letters, digits, `-` or `_`. Cash payments always send an explicit `cashSettlement`
  (`RETURN_CHANGE` or `KEEP_AS_CREDIT`). Voids need a reason and stay visible but never count.
- Balances are server-owned: show `remainingTotalKurus`, `changeDueKurus` and `unappliedPaymentKurus`
  exactly as returned and never recompute them. A bill closes when the server's remaining total is
  zero; unapplied credit is settled as returned cash.
- Discounts: line or bill level, percent sent as integer basis points or fixed kurus, reason required;
  the role cap is enforced by the backend and mapped to a translated message.
- VAT: product prices include VAT and each product has `vatRatePercent`; the bill's per-rate
  `vatBreakdown` is displayed as returned, never calculated on the client.

### Catalog, stock and images
- Barcodes are tenant-scoped; the same code may exist in another business. Check digits and formats
  validated on the client are hints; the backend decides (`400`, `404`, `409`).
- Stock tracking is per product and off by default; untracked products sell freely. Quantities change
  only through server responses (sales and adjustments). Adjustments need a reason; adjusting an
  untracked product answers `422 STOCK_TRACKING_DISABLED`.
- Image uploads: validate type (JPEG, PNG, WebP) and size (2 MiB) on the client for fast feedback;
  the backend decision is final. Resizing is the client's job when needed.

### Receipts, fiscal records and invoices
- Receipts (`BILL_SUMMARY`, `KITCHEN_TICKET`, `PAYMENT_SLIP`) are immutable backend snapshots with
  gapless numbers. Render the stored text, mark reprints as copies, and keep the backend's non-fiscal
  wording unchanged.
- Fiscal results are append-only records of a client or bridge print. The backend fiscal endpoint
  answers `503` until an ÖKC adapter exists; show that as a designed state.
- e-Document invoices are an asynchronous request queue (`QUEUED`, `SENT`, `ACCEPTED`, `FAILED`);
  poll only while a request is in progress, offer retry for failed requests, and show the `503` state
  until an integrator is configured.

### QR menus and reports
- QR menu management is OWNER/CASHIER only. The public menu endpoint is unauthenticated, rate limited
  and `ETag`-cacheable; handle `404` and `429` as designed states. It exposes no tenant or internal ids.
- Reports use the business timezone for day buckets (IANA, default `Europe/Istanbul`); cancelled bills
  and voided payment parts never count; the range report spans at most 366 days inclusive.

### Realtime and browser access
- The `/ws` namespace broadcasts `bill.updated` (including `previousTableId`) to the business room.
  Reconcile it with the query cache; the HTTP response stays the source of truth.
- Backend `.env` settings the web depends on (`CORS_ORIGINS`, `WEB_URL`, `TRUST_PROXY`,
  `PUBLIC_WEB_URL`) are reported, never edited from this repo.

## Code and tests
- TypeScript strict, no `any` without a comment explaining why. Prefer generated API types. Never edit
  `src/lib/api/schema.d.ts` by hand; regenerate it with `npm run api:types`.
- Server Components by default; add `"use client"` only where interactivity requires it.
- Thin components; data access in `features/<area>` hooks; business rules stay in the backend.
  Validate every form with zod and mirror backend limits (password length, 120-character prompts,
  120-character item notes, name lengths, reason lengths) so users get instant feedback.
- Every code change ships with its tests in the same commit. A step is not finished while its tests
  are missing.
  - Unit and component tests: Vitest, Testing Library, MSW handlers in `tests/unit/api`; a file that
    needs a DOM uses the jsdom pragma. Each hook has an MSW test. Stores and clients are created per
    provider, never as server-shared globals.
  - E2E: Playwright projects for phone (320x568), tablet portrait (768x1024), tablet landscape
    (1024x768) and desktop (1280x800), against `tests/e2e/mock-backend.mjs`. Route handlers run on the
    server where browser MSW cannot intercept, so a feature that needs a new endpoint extends the mock
    backend. CI never needs the real backend.
  - Prove each new test can fail: apply one temporary mutation, see the test fail, restore, and record it.
- Mandatory coverage: auth states, role visibility, access levels (`FULL`/`READ_ONLY`/`NONE`), error
  mapping, both locales render, both themes, and no horizontal overflow at 320 px.
- Comments are plentiful, professional and in English. Explain the *why* and how the pieces connect,
  for a developer new to this flow: decision points, non-obvious constraints, backend contracts and
  gotchas. Every file with non-trivial logic starts with a short header comment on its purpose.
  Do not narrate trivial lines. No commented-out code and no dangling TODOs; if something must
  wait, write what is missing and why in `PLAN.md`.
- Names say what a thing is. Keep components small. Reuse before creating.

## Report format (PLAN note and final answer)
Tick the item in `PLAN.md` only when its "Done when" is met, and add a note that states:
1. What changed (files and behavior) and the commit hash.
2. Checks run, with counts (lint, format, typecheck, i18n parity, unit tests, build, e2e).
3. The mutation check that proved a test can fail.
4. Viewports and locales actually run.
5. **Not verified**: live backend, real devices, physical printers, hosted environment, anything skipped.
6. Backend gaps or questions found (reported, not fixed here).
7. Docs consulted, with the check date.
Never write "verified" for something that only ran against mocks; say "against the mock backend".

## Environment
- Local web port is **3001** (the backend uses 3000).
- `NEXT_PUBLIC_API_URL` is the backend origin, for example `http://localhost:3000` locally. Do not add
  `/v1`; the client does. Hosted origins are configured per environment in Vercel; never hard-code them.
- The backend must list the web origin in its `CORS_ORIGINS`, `WEB_URL` must point to the web payment
  return page (for example `http://localhost:3001/en/payment`), `TRUST_PROXY` must match the proxy
  setup, and `PUBLIC_WEB_URL` must be the web origin that QR menu links should use. These are backend
  `.env` settings; report them, do not edit the backend.
- Only variables prefixed `NEXT_PUBLIC_` reach the browser. Never put a secret there.
- Secrets live in Vercel settings and local `.env.local`. Never print them.

## CI/CD
- `ci.yml` runs on every push and PR: lint with `--max-warnings=0`, `format:check`, typecheck, unit
  tests, i18n key parity, build, and Playwright e2e (chromium). npm is cached. Missing translation
  keys fail CI.
- CD is Vercel's Git integration: preview deployments for PRs and production from `main`. `main` is
  protected so a red CI blocks merging. No `deploy.yml`. No merge while CI is red.

## Definition of done
1. The pre-commit checks pass (see Commands) and e2e passes for UI changes.
2. New behavior has tests, and the UI was checked at the mandatory viewports in both locales and both
   themes, with role and read-only states covered.
3. The item is checked off in `PLAN.md` with a note in the report format above.
4. `docs/API-ENDPOINT-COVERAGE.md` and `docs/BACKEND-PARITY-MATRIX.md` are updated when the change adds
   or completes UI for a backend feature.
5. The step is committed with a Conventional Commit message.
6. Report: what changed, how to run it, what is left or unverified.

## Commands
Run from the repo root.

- Install: `npm install` (CI uses `npm ci`)
- Dev (port 3001): `npm run dev`
- Build: `npm run build`; serve the build: `npm run start`
- Lint: `npm run lint`; zero warnings as CI does: `npm run lint -- --max-warnings=0`
- Format: `npm run format`; check only: `npm run format:check`
- Typecheck: `npm run typecheck`
- Unit/component tests: `npm test`; one file: `npm test -- <path>`; watch: `npm run test:watch`
- E2E tests (Playwright): `npm run test:e2e`; one spec: `npx playwright test <path> --workers=1`
- Generate API types from `docs/openapi.json`: `npm run api:types`
- Check translation key parity: `npm run i18n:check`

Pre-commit list (run all that apply, always the first six for code changes):
`npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run typecheck`,
`npm run i18n:check`, `npm test`, `npm run build`; plus `npm run test:e2e` when UI changed.

## Known gotchas
- Stop any stale Next.js process on port 3001 before e2e, or the configured mock backend cannot start.
  Use `--workers=1` when a spec hits rate limits.
- The "Message key parity failed" line in unit-test output comes from an intentional negative fixture
  in `tests/unit/i18n`; it is not a failure of `npm run i18n:check`.
- Next.js 16: `src/proxy.ts` replaces `middleware.ts`. With Cache Components, do not read cookies or
  headers in the root layout for prerendered shells; the theme is applied by a blocking inline script.
- Unknown URLs reach the localized 404 through the `[locale]/[...slug]` catch-all that calls
  `notFound()`; keep it.
- A hook test that uploads files uses Node's `File`, because the MSW interceptor cannot read jsdom Blob
  bytes.
- Browser mutations must not assume `crypto.randomUUID()` exists: local HTTP/Tailscale development can
  lack that API, so idempotency-key generation needs a `crypto.getRandomValues()` fallback.

---
If anything below conflicts with the rules above, the rules above win.

## Next.js
This project's Next.js version is likely newer than what you know. Read the current documentation
(https://nextjs.org/docs) before using any API, and check first-party features before adding a
library.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
