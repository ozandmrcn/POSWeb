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
   surface. Guests may also order, call the waiter and pay an order through the provider's hosted
   page where the backend enables it (backend Phases 41-46).

The web client only consumes the backend API. It never owns business rules, prices, VAT, roles,
stock, receipt numbers or payment state.

## Tests: write them, do not run them
The owner runs and fixes the tests in a separate test session after all the work is done. Many sessions
work at the same time, and each one running its own tests overloads the machine.
- **Still write the tests.** Every code change ships with its unit and e2e tests in the same commit.
- **Do not run** Vitest, Playwright, `npm run check`, `npm run e2e` or `npm run build`, not even for one
  file, before a commit or in the background. Do not ask a subagent or another session to run them.
- **Allowed:** `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm run i18n:check`, once
  at the end of the work.
- Commit without test results. Write "tests written, not run" in the report and list the new or changed
  test files, so the test session knows where to look. Never say that the tests pass.
- **Exception:** the owner asks for a test run in the current session ("run the tests", "do the CI").
  Then use the commands and rules below, and leave no test process running at the end.
- This section overrides every other instruction in this file and in the project skills that says to run
  tests, a build, a mutation check or a viewport check. Those apply only in a test session.

## Work fast without losing quality
- **Match the process to the task.** A question or review needs no plan and no checks. A small fix needs
  the related code and its test. The full routine below is for `PLAN.md` items and
  new features.
- **Search the large files; never read them whole.** Together they would fill most of a context window.

  | File | Size | How to use it |
  |---|---|---|
  | `PLAN.md` | 250 KB | open items: search `^\s*- \[ \]`; then read only that item and its phase intro |
  | `docs/openapi.json` | 290 KB | search the path or schema name, read that block |
  | `src/lib/api/schema.d.ts` | 10,000 lines | generated; search the operation or schema name |
  | `docs/API-ENDPOINT-COVERAGE.md` | 200 KB | search the endpoint |
  | `docs/OVERNIGHT-LOG.md` | 75 KB | history only; skip unless asked |
  | `messages/*.json`, `tests/unit/api/handlers.ts`, `tests/e2e/mock-backend.mjs`, `bills-page-content.tsx` | 2,300–4,600 lines | search the namespace, route or component |
- **Start from the code map** (see Structure), then read the closest existing example and copy its pattern.
- **In a test session, test narrowly first, then fully:** one unit file with
  `npm test -- <path>`, one spec with `npm run e2e -- <spec>`, then `npm run check` once at the end.
- **Run independent commands at the same time.** Never run `build` next to `typecheck` or another build:
  they share `.next`.
- **Fix the cause.** Reproduce a bug (ideally as a failing test) before changing code. After two failed
  attempts at the same fix, stop and re-read the evidence instead of trying variations.

## Locations
- This repo (web): `C:\Users\ozanp\Desktop\POSWeb` — GitHub: https://github.com/ozandmrcn/POSWeb
- Backend repo: `C:\Users\ozanp\Desktop\POSBackend` (NestJS, PostgreSQL, RabbitMQ or monolith mode).
- The backend is the source of truth for every API contract. The Swagger JSON of the running backend
  (`/docs-json`, outside production) is the contract; `docs/openapi.json` is our snapshot of it.
- Read only what the task needs:

  | Task touches | Read first (backend files are under `POSBackend`) |
  |---|---|
  | any API call | the endpoint in `docs/openapi.json`; backend `docs\API-CONVENTIONS.md` (errors, pagination, concurrency, money) |
  | an unclear or new backend feature | backend `README.md` (API map, access levels, data model), the item in backend `PLAN.md`, backend `AGENTS.md` (rules, scope) |
  | receipts, printing, fiscal | backend `docs\CLIENT-PRINTING.md`, `docs\PHASE13-DESIGN.md` |
  | stock, QR menus | backend `docs\PHASE15-DESIGN.md` |
  | bill transfer, linked tables, table activity | backend `docs\PHASE18-DESIGN.md` |
  | sessions, data flow | `docs/ARCHITECTURE.md` |
  | an authenticated POS screen | `docs/POS-OPERATING-SYSTEM-DESIGN.md` |
  | roles, launcher, dashboard | `docs/ROLE-AWARE-POS-ROADMAP.md` |
  | a decision (`Dnn`) | `docs/DECISIONS.md` |
  | what the UI covers | `docs/BACKEND-PARITY-MATRIX.md`, `docs/API-ENDPOINT-COVERAGE.md` (check the backend commit they name; they can lag) |
- Never edit the backend from this repo. If the API is missing something or contradicts its docs,
  stop and report it; the owner decides whether the backend changes.

## Before every task
1. Pick the work. If the user names a task, do that. Otherwise take the first unchecked `PLAN.md` item
   (search, do not read the whole file). Skip items marked `(human)`, postponed items, and items blocked
   by a decision that is not yet recorded.
2. Audit first. Read the existing code related to the item. Do not assume files, components or APIs
   exist, and do not rebuild what already exists: record what is already done and build only the real gap.
3. For API work, read the endpoint in `docs/openapi.json`. Do not write calls from memory. Compare the
   commit in `docs/openapi.README.md` with `git -C ../POSBackend log -1 --format=%h`; if the snapshot is
   older, say so. A missing endpoint may already exist in the backend: check before reporting a gap.
4. If the item names an owner decision (a `Dnn`) that is not recorded in `docs/DECISIONS.md`, or needs
   a new dependency, stop and ask.
5. State a short plan (files to change, tests to add, viewports to verify), then implement.
6. Running unattended (overnight supervisor) and no one can answer: do not guess. Write the blocker in
   the item's PLAN note, leave the item unticked, and stop. If every open item is blocked, stop with one
   short message; do not create report files in the repo root.

## Rules you must never break
- Do ONE `PLAN.md` item per task, then stop and report (the owner may approve an exception in the task).
  Product work the owner asks for outside the plan gets a short dated note in the current phase of `PLAN.md`.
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
- Run the static checks (see Tests). Tests and the build run only in a test session.
- Work on the branch you were given. Never rewrite history or force-push `main`; add a new commit.

## Scope
- Frontend only. No server business logic beyond thin Next.js route handlers for auth cookies and
  safe proxying (see Authentication).
- Payments are the SaaS subscription and, when the business turns it on, guests paying an order, both
  via the backend's iyzico **sandbox** hosted form. The buyer form is never stored or logged.
  Never collect card data in our own fields. Never build live charging.
- The web client may expose the backend's optional features: stock tracking and its ledger, product
  barcodes, immutable non-fiscal receipt snapshots, fiscal-result recording, the asynchronous
  e-Document invoice request queue, named QR menus and the public live menu. It never owns the rules
  behind them and never controls physical hardware. Printing is browser or bridge printing triggered
  by the user.
- Out of scope: cafe-customer payment processing, live card charging, physical cash-register (ÖKC)
  integration and printer drivers, and warehouse automation.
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
    src/app/[locale]/(app)/payment/ payment return page (`/{locale}/payment`)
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
    scripts/                        parallel check, isolated e2e, translation key parity
    docs/                           decisions, architecture, design briefs, OpenAPI snapshot
    .claude/                        Claude Code skills, edit guards and the format-on-edit hook
Keep the groups splittable: marketing and public code never import from `(app)` or `(admin)`, so the
app can move to its own subdomain/project later. If the real tree differs from this list, trust the
code and report the drift.

### Code map (where to start)
| Topic | Start here |
|---|---|
| route access by role and access level | `src/components/layout/pos-route-guard.tsx` |
| POS shell and dock, admin shell | `src/components/layout/app-shell.tsx`, `admin-shell.tsx` |
| dashboard launcher | `src/features/dashboard/components/pos-os-home.tsx` |
| floor, order screen, table payment | `src/features/tables/components/` (`tables-page-content`, `order-entry-page-content`, `payment-dialog-route`) |
| bills, payment, realtime | `src/features/bills/` (`payment-workspace`, `quick-pay-form`, `realtime.ts`) |
| overview, analytics (`/analytics`), history (`/reports`) | `src/features/reports/components/` |
| sessions, `401` replay | `src/lib/session/session.ts`, `src/lib/api/replay-guard.ts` |
| HTTP client, `ApiError`, idempotency keys | `src/lib/api/client.ts` |
| error codes | `ApiErrorCode` in `src/lib/api/types.ts`; each feature maps codes to its own translations |
| money, dates, durations | `src/lib/money.ts`, `src/lib/dates/business-date.ts`, `src/lib/duration.ts` |
| tokens and themes | `src/app/globals.css`, `src/lib/theme.ts` |

### Adding or changing an endpoint
1. Shapes: alias the generated schema in `src/lib/api/types.ts`; add new error codes to `ApiErrorCode`.
2. Key: extend `features/<area>/keys.ts`. The key starts with `["business", businessId, ...]` and
   contains every query parameter.
3. Hook: one file in `features/<area>/hooks`. Copy `use-list-bills.ts` for a read, `use-move-bill.ts`
   for a mutation with `If-Match` and `Idempotency-Key`, `use-adjust-stock.ts` for one without a
   version. Wrap calls in `manager.withSessionRetry`.
4. On success seed the cache with the returned object, then invalidate by the `all` prefix.
5. Tests: MSW handler in `tests/unit/api/handlers.ts` and a hook test for success, the error code and the
   headers sent. If a screen uses it, extend `tests/e2e/mock-backend.mjs` too.
6. Translate new codes and copy in both message files.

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
`docs/POS-OPERATING-SYSTEM-DESIGN.md` is the full brief; read it before changing a POS screen. In short:
- The app is the cafe's operating system, not a generic analytics dashboard. The dashboard is the
  launcher; every screen has its own job and layout (tables = live floor map, bills = transaction
  workspace, menu = catalog studio, stock = ledger, analytics = intelligence, reports = history). Do not
  clone one page layout for every route.
- **Navigation is one floating bottom dock on every viewport**, with no global sidebar or rail in the POS
  app and no generic SaaS header on tool screens; tests enforce this. Only the admin panel has a sidebar.
  Feature tabs stay inside each workspace. Optional apps are filtered by backend role.
- The first view answers "what needs attention now?" and shows the primary next action; secondary detail
  lives in panels, drawers or dedicated workspaces.
- Tablet is a first-class surface, not a scaled phone.
- Motion is short and purposeful, never delays work, shifts layout or hides a state, and respects
  `prefers-reduced-motion: reduce`.
- Label preview data clearly; it must not look like backend truth. Loading, empty, read-only,
  feature-disabled and error states belong to the same designed surface.
- The Menulux reference is inspiration only: do not copy its branding, text, illustrations or layout.
- If a new screen does not fit the brief, document its role and interaction model there before coding.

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
| `md` | 768 | tablets portrait (768, 810, 820) | two panes (list + detail), bottom dock |
| `lg` | 1024 | tablets landscape (1024, 1180, 1194), small laptops | three panes (tables / bill / menu), bottom dock |
| `xl` | 1280 | laptops, desktop | bottom dock, denser tables, side panes stay visible |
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
  actions (add item, close bill, pay). Keep at least 8 px between adjacent targets. The joined payment
  keypad (keys at least 56 px high, no gaps) is an owner-approved exception.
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
- Backend error `code` values map to translated messages. Each feature has one mapping, not one per
  component. Never show raw backend messages to users.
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
  in the OpenAPI snapshot and backend `docs\API-CONVENTIONS.md`; a new code is mapped in the same change.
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
- Receipts (`BILL_SUMMARY`, `PAYMENT_SLIP`) are immutable backend snapshots with gapless numbers. A
  kitchen ticket is not a receipt; it is the response of sending a bill to the kitchen. Render the stored text, mark reprints as copies, and keep the backend's non-fiscal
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
  - In a test session, prove each new test can fail: apply one temporary mutation, see the test fail, restore, and record it.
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
Keep the note under about 10 short lines: `PLAN.md` is already very large, and the commit holds the
details. Never write "verified" for something that only ran against mocks; say "against the mock backend".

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
1. The static checks pass. Tests are written, and reported as not run unless this is a test session.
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
- **All checks in parallel: `npm run check`** (lint, format, typecheck, i18n parity, unit tests; about
  1 minute instead of 3). With the build: `npm run check -- --build`. Only failures print output.
- **E2E on its own ports: `npm run e2e`**; one spec: `npm run e2e -- <path>`; one viewport:
  `npm run e2e -- <path> --project=phone-320`. It builds, starts a fresh mock backend, and works while
  `npm run dev` is open. Add `--no-build` only when nothing but a spec or the mock changed.
- E2E as CI runs it (dev server on 3001): `npm run test:e2e`
- Generate API types from `docs/openapi.json`: `npm run api:types`
- Check translation key parity: `npm run i18n:check`

Full list for a test session: `npm run check -- --build` (it covers lint with zero warnings,
`format:check`, `typecheck`, `i18n:check`, unit tests and the build), plus `npm run e2e` when UI changed.
Docs-only changes need `npm run format:check`.

## Known gotchas
- `npm run test:e2e` reuses whatever listens on port 3001. If that is a dev server using `.env`, the
  specs run against the **real backend**. Prefer `npm run e2e`. Never stop a server you did not start.
- The mock backend keeps its state for the whole run and all specs share it. Create the data a spec needs
  and do not assume a table is free. Use `--workers=1` when a spec hits rate limits.
- `npm run e2e` leaves a build in `.next` that points at the mock. Run `npm run build` before
  `npm run start`.
- On the owner's machine `npm` can fail in Git Bash with exit code 126 (`~/bin/bash` is not a Windows
  program). Use PowerShell, or run `node scripts/check.mjs` and `node scripts/e2e.mjs` directly.
- PowerShell `>` and `Tee-Object` can write UTF-16. Do not redirect command output into the repo.
- Some unit tests read source files as text (layout, tokens, components, route splitting). A changed class
  name can fail them; update the assertion only when the change is intended.
- Under `next dev`, intercepted routes can repeat the interception marker in the route params. The payment
  dialog therefore reads the table id from the address; keep it that way.
- Do not add `tables/default.tsx` to silence the dev-only "instant navigation" log; it breaks the
  production build.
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
