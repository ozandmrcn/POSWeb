# AGENTS.md

## Project
Web client for a multi-tenant, subscription-based POS (order and bill tracking) SaaS for cafes.
One Next.js project serves three surfaces:

1. **Marketing site** (public, SEO, sales): home, features, pricing, contact, sign-up/sign-in entry.
2. **POS app** (authenticated): tables, bills, menu, reports, staff, profile, subscription and payment.
3. **Admin panel** (separate administrator accounts): business lifecycle, subscriptions, users.

The web client only consumes the backend API. It never owns business rules, prices, roles or
payment state.

## Locations
- This repo (web): `C:\Users\ozanp\Desktop\POSWeb` — GitHub: https://github.com/ozandmrcn/POSWeb
- Backend repo: `C:\Users\ozanp\Desktop\POSBackend` (NestJS, PostgreSQL, RabbitMQ or monolith mode).
- The backend is the source of truth for every API contract. Read these files there before
  touching any feature that calls the API:
  - `C:\Users\ozanp\Desktop\POSBackend\README.md` (API map, access levels, auth, data model)
  - `C:\Users\ozanp\Desktop\POSBackend\PLAN.md` (what is implemented, verified and unverified)
  - `C:\Users\ozanp\Desktop\POSBackend\AGENTS.md` (backend rules and scope)
  - `C:\Users\ozanp\Desktop\POSBackend\docs\API-CONVENTIONS.md` (response/error shapes, pagination,
    concurrency, money)
  - the Swagger JSON served by the running backend (`/docs` outside production) is the contract.
- Never edit the backend from this repo. If the API is missing something or contradicts its docs,
  stop and report it; the owner decides whether the backend changes.

## Before every task
1. Read `PLAN.md` and find the first unchecked item, unless the user names another.
2. Read the existing code related to that item. Do not assume files, components or APIs exist.
3. For API work, re-read the relevant backend README/Swagger section. Do not write calls from memory.
4. State a short plan (files to change, tests to add, viewports to verify), then implement.

## Rules you must never break
- Do ONE `PLAN.md` item per task, then stop and report.
- Never delete, skip or weaken a test to make it pass.
- Never commit secrets. Keep `.env.example` up to date.
- Never trust or send `tenantId`, role, price or payment status as client authority. The backend
  derives them from the verified token. The only business id the client may send is the optional
  `businessId` on billing checkout/cancel, and the backend proves ownership.
- Never grant UI access from the payment redirect alone. Access comes only from backend state
  (`GET /v1/auth/me`, `GET /v1/businesses/{id}`).
- Never store tokens in `localStorage`/`sessionStorage`, never put them in URLs, never log them.
- Never mix user and admin sessions. They are separate token types and must never share storage,
  cookies, clients or code paths that could confuse them.
- Server data lives only in TanStack Query; Zustand holds client-only state and never persists
  tokens or tenant data.
- Components never call fetch or the API client directly; every endpoint has one custom hook in
  `features/<area>/hooks`.
- Ask before adding a dependency not listed in the Stack section.
- If a requirement is unclear or contradicts this file or the backend docs, ask. Do not guess.
- Do not claim something works unless you ran it. Report what you could not run.
- Leave no finished work uncommitted: every completed step ends with its own commit.

## Git workflow
- All code, identifiers, comments, tests, docs and commit messages are in English. Only the
  translation files hold Turkish text.
- Commit at the end of every completed step (one `PLAN.md` item, or one self-contained change).
- Keep commits small and focused. Use Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`,
  `test:`, `refactor:`, `ci:`, `build:`, `style:`.
- Stage files explicitly and review `git diff --cached` before committing. Never commit `.env*`
  (except `.env.example`), keys, tokens or dumps.
- Run the checks that cover the change before committing. If a check could not be run, report it.
- Do not rewrite or force-push `main`. Add a new commit instead.

## Scope
- Frontend only. No server business logic beyond thin Next.js route handlers for auth cookies and
  safe proxying (see Authentication).
- Payments are only for the SaaS subscription, via the backend's iyzico **sandbox** Checkout Form.
  Never collect card data in our own fields. Never build live charging.
- Out of scope: cafe-customer payment processing, live card charging, physical cash-register
  integrations, printer drivers and warehouse/inventory automation. The web client may expose the
  backend's optional stock-tracking ledger, immutable receipt snapshots, fiscal-result recording,
  and client-triggered/browser or bridge printing contracts; it never owns those business rules or
  controls physical hardware.
- Optional backend providers (image storage, mail, AI image generation) may be disabled and answer
  `503 FEATURE_DISABLED`. The UI must degrade gracefully: hide or disable that feature with a clear
  message, never break the rest of the screen.

Product strategy (`docs/DECISIONS.md` D10): one product serves all roles (waiter, cashier, owner,
customer) on all platforms (web, Android, others). All business logic lives in the backend; the web
client is online-only; offline support is a mobile-app local queue that syncs when online; the
backend only needs replay-safe (idempotent) APIs.

## Stack
Next.js (App Router), React, TypeScript (strict), npm, Tailwind CSS, shadcn/ui, `next-intl`
(`en` and `tr`), TanStack Query, Zustand (client-only UI/session state), react-hook-form + zod, `openapi-typescript` (types generated from
the backend Swagger JSON), `socket.io-client`, Vitest + Testing Library, MSW, Playwright, ESLint,
Prettier, GitHub Actions (CI only), Vercel (hosting and CD through its Git integration).
The Next.js version is likely newer than what you know; read the current docs before using any API.
There is no separate `deploy.yml`; Vercel deploys. CI must be green before merge.

## Structure (single Next.js project, route groups)
    src/app/[locale]/(marketing)/   public sales pages
    src/app/[locale]/(app)/         authenticated POS app
    src/app/[locale]/(admin)/       admin panel (noindex, separate login)
    src/app/[locale]/payment/       return page after the iyzico redirect
    src/app/api/                    thin route handlers (auth cookies only)
    src/components/ui/              shadcn/ui primitives
    src/components/                 shared components (layout shell, lists, forms)
    src/features/<area>/            feature code: components, hooks, schemas, api calls
    src/features/<area>/hooks/      one custom hook per backend endpoint
    src/features/<area>/keys.ts     query key factory (includes business id)
    src/stores/                    Zustand stores and providers (client-only)
    src/lib/api/                    generated types, typed fetch client, error mapping
    src/lib/                        utilities (money, dates, env)
    src/i18n/                       routing, request config, locale detection
    messages/en.json, messages/tr.json
    tests/e2e/                      Playwright specs
Keep the app group splittable: no marketing code may import from `(app)` or `(admin)`, so the app
can move to its own subdomain/project later.

## Dimensions and responsive design (most important UI rule)
Design identity: follow decision D8 and the approved tokens; never hard-code colors, use semantic
tokens.
The product is **mobile first** and must be fully usable on **tablets**. The POS runs on phones and
tablets at the counter, often one-handed, in portrait and landscape.

### POS operating-system product direction
The authenticated app is not a generic analytics dashboard. Treat it as the operating system of the
cafe: when a user opens it, they should feel that they have entered the cafe's own operating
environment, with a stable shell, a clear workspace, and purpose-built tools.

- The dashboard is the home/workspace of the POS operating system. It is an operations command
  center, not a placeholder card grid: show shift context, live floor awareness, high-value metrics,
  recent activity and thumb-reachable actions.
- The app shell is the system chrome. Navigation should feel like a dock or launcher, while the
  active screen feels like an open first-party app inside the same product. Keep business identity,
  active business/shift, notifications, theme and profile context consistently available.
- Every major screen must have its own job and visual emphasis while sharing the same system language:
  dashboard = command center; tables = live floor map; bills = transaction workspace; menu = catalog
  studio; reports = business intelligence; staff = people hub; profile/settings = identity and
  configuration; subscription = account and access center. Do not clone one generic page layout for
  every route.
- Use progressive disclosure. The first view should answer "what needs attention now?" and expose the
  primary next action; secondary detail can live in panels, drawers or dedicated workspaces.
- Inspiration may come from the supplied Menulux page and screenshot (strong card hierarchy,
  product-specific surfaces and clear calls to action), but do not copy their branding, text,
  illustrations or layout one-for-one. Build an original POS identity using this repo's semantic
  tokens and D8 direction.
- Motion is part of the product language: use short, purposeful entrance, state-change and panel
  transition animations to make the system feel alive. Never animate critical content in a way that
  delays work, causes layout shift or hides a state. Every animation must respect
  `prefers-reduced-motion: reduce`.
- Tablet is a first-class operating surface, not a scaled phone. At tablet portrait use a focused
  two-pane workspace; at tablet landscape use the three-pane POS rhythm where the feature supports
  it; at desktop add density and a full labelled sidebar without changing the mental model.
- Use honest data states. A visual prototype may use clearly labelled preview data, but it must not
  present invented values as backend truth. When an endpoint is connected, server data and backend
  states win; loading, empty, read-only, feature-disabled and error states must belong to the same
  designed surface.
- Read `docs/POS-OPERATING-SYSTEM-DESIGN.md` before changing an authenticated POS screen. If a new
  screen does not fit the map, document its role and unique interaction model there before coding.

### Mobile first means
- Base styles (no prefix) are the phone layout. Larger screens are added with `sm:`/`md:`/`lg:`
  and so on, never the other way round. Do not write desktop styles and then shrink them.
- The smallest supported viewport is **320 px wide**. At 320 px nothing may scroll horizontally,
  overflow, overlap or be cut off.

### Breakpoints (Tailwind defaults; do not invent new ones without asking)
| Token | Min width | Typical devices | POS layout |
|---|---|---|---|
| base | 0 | phones (320–639) | one column, bottom navigation, full-screen sheets |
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
Also check rotation (portrait to landscape) on the POS screens and 200% browser zoom.

### Rules
- **Touch targets:** at least 44x44 CSS px for every interactive element, 48 px for primary POS
  actions (add item, close bill, pay). Keep at least 8 px between adjacent targets.
- **Spacing and sizing:** 4 px base grid. Use `rem` for type and spacing so user font-size settings
  work; avoid fixed pixel widths and heights for containers. Prefer fluid layouts (flex, grid,
  `min-w-0`, `max-w-*`, `clamp()`) over breakpoint-only fixes.
- **Type:** body text at least 16 px. Form inputs are at least 16 px, otherwise iOS Safari zooms on
  focus. Line length for reading text stays around 45–75 characters (`max-w-prose`).
- **Viewport units:** use `dvh`/`svh`, not `vh`, for full-height screens so mobile browser bars do
  not hide content. Set `viewport-fit=cover` and respect `env(safe-area-inset-*)` for fixed bars
  (bottom navigation, sticky action bars).
- **Never block zoom:** no `maximum-scale=1` or `user-scalable=no`.
- **Navigation:** bottom navigation on phones; side rail from `md`; full sidebar from `xl`. Primary
  actions sit in the thumb zone (bottom) on phones. Keyboard open must not hide the focused input
  or the primary action.
- **Tables and data:** wide tables never force horizontal page scroll. On phones render rows as
  cards or use a deliberate, labelled scroll container; from `md` show real tables.
- **Dialogs and menus:** full-screen sheets or bottom drawers on phones; centered dialogs from `md`.
- **Hover and pointer:** hover-only affordances are forbidden. Style hover only inside
  `@media (hover: hover)`. Use `pointer: coarse` to enlarge targets on touch devices.
- **Orientation:** layouts must work in both orientations; do not lock orientation.
- **Content stability:** reserve space for images and async content (aspect ratio, skeletons) to
  avoid layout shift. Product images may be missing (`imageUrl` null): always design the placeholder.
- **Long text:** Turkish strings are often longer than English. Design for ~40% growth, truncate or
  wrap deliberately, never overflow.
- **Performance on phones:** keep the initial JS small on marketing pages, lazy-load heavy admin and
  chart code, optimize images with `next/image`. Do not ship the admin panel to POS users.
- **Accessibility:** WCAG 2.2 AA target: contrast, visible focus, labels on every control, semantic
  landmarks, `prefers-reduced-motion` respected.

## Internationalization (en and tr)
- Locales: `en` and `tr`, routes prefixed (`/en/...`, `/tr/...`). Default locale is decided in
  this order: user's saved choice (cookie), then the browser `Accept-Language`, then the country
  hint from the hosting platform (Turkey means `tr`), then `en`. The user can always switch
  manually and the choice is remembered.
- No hard-coded user-facing strings in components. Every string lives in `messages/en.json` and
  `messages/tr.json` with identical keys. Missing keys fail CI.
- Use ICU plurals and locale-aware dates and numbers. Money is always shown with `Intl.NumberFormat`
  in the **currency the API returns** (TRY today). Do not convert or localize the currency itself.
- Backend error `code` values map to translated messages in one place. Never show raw backend
  messages to users.
- Set `<html lang>` and `hreflang` alternates on marketing pages.

## Authentication and sessions
- Backend rules to respect: short-lived access token, rotating refresh token (save the new pair on
  every refresh), user and admin tokens are not interchangeable, an account with no business gets a
  claim-less token (`activeBusinessId: null`).
- Planned strategy (confirm in `PLAN.md` item 0.1 before building): the refresh token lives in an
  httpOnly, secure, same-site cookie managed by thin Next route handlers; the access token lives in
  memory only. The WebSocket authenticates with the access token in the Socket.IO **auth payload**
  only; the backend rejects tokens in the query string.
- Handle the states explicitly: signed out, signed in without a business (create one first), signed
  in with a business, business switching, and session expiry (refresh once, then sign out).
- The active business is authoritative in the backend session and access-token claims. After login,
  if the account has multiple memberships, the UI must show an explicit business/workspace chooser;
  it must never infer a cafe from the browser, URL, device label or client-controlled tenant id.
- Each browser/device session may keep a different active business through the backend
  `POST /v1/auth/switch-business` flow. The same browser profile has one user refresh cookie and
  therefore one active business at a time; use the in-app switcher or separate browser profiles for
  simultaneous cafe work. Never persist the active business or tenant data in localStorage or
  sessionStorage. After create/switch, adopt the returned access token and clear/reset all
  tenant-scoped Query and client state before rendering the new workspace.
- Admin login has its own page, its own session handling and `noindex`.

## Backend contract rules the UI must follow
- Money is integer kurus. Never use floating point for money; format only at display time.
- List endpoints use cursor pagination; build lists with infinite loading or "load more".
- Bill mutations use `If-Match` with the bill `version`. On `409 VERSION_CONFLICT` refresh the bill
  from the returned payload and let the user decide. Bill close and checkout start require an
  `Idempotency-Key`: generate one per user intent (UUID), reuse it on retry, never per click.
- Access levels come from the backend: `FULL`, `READ_ONLY`, `NONE`. In `READ_ONLY` show a clear
  banner, keep reads working and disable or hide every write; handle `403 ACCESS_READ_ONLY`
  gracefully anyway. With `NONE` route the owner to the subscription/payment screen.
- Roles: OWNER, CASHIER, WAITER. Hide what a role cannot do, but never rely on hiding: always handle
  `403`. A user may be OWNER in one business and CASHIER in another; the active membership decides.
- Stable error codes (for example `ACCESS_READ_ONLY`, `FEATURE_DISABLED`, `VERSION_CONFLICT`,
  `IMAGE_TOO_LARGE`, `UNSUPPORTED_IMAGE_TYPE`, `IMAGE_GENERATION_LIMIT_EXCEEDED`) are mapped to
  translated messages. Check the backend docs for the full list.
- Image uploads: validate type (JPEG, PNG, WebP) and size (2 MiB) on the client for fast feedback,
  but the backend decision is final. Resizing is the client's job; do it before upload when needed.
- Realtime: the `/ws` namespace broadcasts `bill.updated` to the business room. Reconcile it with the
  query cache; the HTTP response stays the source of truth.

## Code and tests
- TypeScript strict, no `any` without a comment explaining why. Prefer generated API types.
- Server Components by default; add `"use client"` only where interactivity requires it.
- Thin components; data access in `features/<area>` hooks; business rules stay in the backend.
  Validate every form with zod and mirror backend limits (password strength, 120-character prompts,
  120-character item notes, name length) so users get instant feedback.
- Every code change ships with its tests in the same commit: unit/component tests for logic and
  components, and a Playwright e2e for the changed flow. A step is not finished while its tests are
  missing. Each hook has an MSW test and stores are created per provider, not as server-shared
  globals.
- Playwright runs the viewport matrix above (at least one phone, one tablet portrait, one tablet
  landscape and one desktop project). Tests use MSW or a mocked API; CI never needs the real backend.
- Mandatory tests: auth states, role visibility, access levels (`FULL`/`READ_ONLY`/`NONE`), error
  mapping, both locales render, and no horizontal overflow at 320 px.
- Comments are plentiful, professional and in English. Explain the *why* and how the pieces connect,
  for a developer new to this flow: decision points, non-obvious constraints, backend contracts and
  gotchas. Every file with non-trivial logic starts with a short header comment on its purpose.
  Do not narrate trivial lines. No commented-out code and no dangling TODOs; if something must
  wait, write what is missing and why in `PLAN.md`.
- Names say what a thing is. Keep components small. Reuse before creating.

## Environment
- Local web port is **3001** (the backend uses 3000).
- `NEXT_PUBLIC_API_URL` is the backend origin, for example `http://localhost:3000` locally. Do not add
  `/v1`; the client does.
- The backend must list the web origin in its `CORS_ORIGINS`, and `WEB_URL` must point to the web
  payment return page (for example `http://localhost:3001/en/payment`). These are backend `.env`
  settings; report them, do not edit the backend.
- Only variables prefixed `NEXT_PUBLIC_` reach the browser. Never put a secret there.
- Secrets live in Vercel settings and local `.env.local`. Never print them.

## CI/CD
- `ci.yml`: on every push and PR run lint, `format:check`, typecheck, unit tests, build, and
  Playwright e2e (when item 1.x adds it). Cache npm. Fail on missing translation keys.
- CD is Vercel's Git integration: preview deployments for PRs and production from `main`. Protect
  `main` so a red CI blocks merging. No `deploy.yml`.
- No merge while CI is red.

## Definition of done
1. Lint, typecheck, tests and build pass.
2. New behavior has tests, and the UI was checked at every mandatory viewport in both locales.
3. The item is checked off in `PLAN.md`.
4. The step is committed with a Conventional Commit message.
5. Report: what changed, how to run it, what is left or unverified.

## Commands
Run from the repo root. Filled in by `PLAN.md` item 0.3; until then these are the intended names.

- Install: `npm install`
- Dev (port 3001): `npm run dev`
- Build: `npm run build`; run the build: `npm run start`
- Lint: `npm run lint`
- Format: `npm run format`; check only: `npm run format:check`
- Typecheck: `npm run typecheck`
- Unit/component tests: `npm test`; one file: `npm test -- <path>`
- E2E tests (Playwright): `npm run test:e2e`
- Generate API types from the backend Swagger JSON: `npm run api:types`
- Check translation key parity: `npm run i18n:check`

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
