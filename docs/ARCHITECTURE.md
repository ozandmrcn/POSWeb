# POSWeb architecture notes

This document explains the decisions that are easy to violate when changing the web client. It complements `AGENTS.md`, `PLAN.md`, and `docs/DECISIONS.md`.

## Request and rendering flow

The locale proxy resolves `/en` or `/tr`, applies locale detection and protects route boundaries. Server Components provide page structure and metadata. Client Components are limited to interactive forms, session state, TanStack Query consumers, and browser-only behavior.

The marketing route group does not import POS or admin feature modules. The authenticated POS route group owns the user QueryProvider and POS route guard. The admin route group uses the separate admin session and its own protected workspace. This keeps the admin bundle and tenant data out of the public marketing surface.

## API ownership

Components do not call `fetch` or the API client directly. Each endpoint belongs to one feature hook. Hooks create authenticated requests, attach retry-safe headers, invalidate or seed the correct query keys, and expose backend errors to the component.

The backend owns tenant identity from the verified token. The client may use the active business returned by the backend to select query keys, but it must never grant access because of a URL, local storage value, payment redirect, or client-supplied role.

## Sessions

User and admin sessions are separate systems:

| Boundary   | User session                      | Admin session                          |
| ---------- | --------------------------------- | -------------------------------------- |
| Cookie     | `pos_user_refresh_token`          | `pos_admin_refresh_token`              |
| API area   | `/v1/auth/*` and user endpoints   | `/v1/admin/auth/*` and admin endpoints |
| Manager    | `session`                         | `adminSession`                         |
| Route area | POS and user-facing account pages | `/admin/*`                             |

Access tokens live in memory. Refresh tokens are handled only by the appropriate thin Next.js route handlers. A user token must never be sent to an admin endpoint, and an admin token must never be accepted by a user session.

## Server state and mutations

TanStack Query owns server state. Client-only state lives in React state, URL state or the framework-free session managers (D11), and never holds tokens in browser storage, tenant data or authoritative payment state.

Bill mutations are concurrency-sensitive:

1. Render the backend bill and retain its `version`.
2. Generate one idempotency key for the user intent.
3. Send `If-Match` with that rendered version and the same idempotency key on a retry.
4. Treat the returned bill as authoritative and seed the detail cache before refetching related queries.
5. On `VERSION_CONFLICT`, refresh and let the user review the new bill.

Cash payments must include an explicit `cashSettlement` choice. `RETURN_CHANGE` records money returned to the customer; `KEEP_AS_CREDIT` preserves excess cash as `unappliedPaymentKurus` for later products. `changeDueKurus` is a payment record value and is not a bill-balance input.

## Money

All amounts are integer kurus. Never use floating point for business calculations. Inputs are parsed to kurus, API values remain integers, and `Intl.NumberFormat` is used only when rendering the API-provided currency.

The frontend does not calculate `remainingTotalKurus`, `paidTotalKurus`, `unappliedPaymentKurus`, or `changeDueKurus`. It displays the backend response and uses the backend version for the next mutation.

## Feature boundaries

Feature code lives under `src/features/<area>` and is organized into components, hooks, keys and schemas. Shared visual primitives live under `src/components/ui`; layout shells live under `src/components/layout`. Marketing copy and locale routing are not shared with authenticated feature code unless the dependency is explicitly presentation-only.

Optional backend providers may return `FEATURE_DISABLED` or `503`. The UI should keep the surrounding screen usable, hide or disable the unavailable action, and show a translated explanation rather than exposing raw backend text.

## Responsive and accessibility contract

Phone layouts use one column and bottom navigation. Tablet portrait uses a focused two-pane layout, tablet landscape can use three panes, and desktop adds density without changing the mental model. Dialogs become full-screen sheets or drawers on phones and centered dialogs from `md`.

Interactive controls have visible focus, labels, keyboard access and at least 44 px touch targets. Primary POS actions use at least 48 px. Layouts must remain usable at 320 px, 200% zoom and both orientations. Animations respect `prefers-reduced-motion`.

## Verification and release status

Unit tests use Vitest, Testing Library and MSW. E2E tests use Playwright with a repository mock backend; CI does not require a live backend. The mandatory viewport matrix is documented in `AGENTS.md` and `PLAN.md`.

Production Lighthouse mobile baselines were recorded for the production build in `PLAN.md`. Hosted production smoke, production domain setup, real provider delivery and a hosted monitoring service remain outside the verified local workflow.
