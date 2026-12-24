# POSWeb

POSWeb is the web client for a multi-tenant, subscription-based point-of-sale SaaS for cafes. It provides a public marketing site, an authenticated POS workspace, and a separate administrator panel in one Next.js application.

The web client consumes the POSBackend API. Business rules, tenant authority, prices, roles, payment state, and subscription state remain in the backend.

## Surfaces

- **Marketing:** localized sales pages, pricing, contact, registration and sign-in entry points.
- **POS workspace:** dashboard, tables, bills, menu, reports, staff, profile, subscription and payment screens.
- **Admin panel:** separate administrator session, business lifecycle, subscription administration, user administration and protected design references.

## Requirements

- Node.js 26.x (`.nvmrc`)
- npm
- POSBackend running locally on port 3000 for authenticated API flows

## Local setup

```bash
npm install
copy .env.example .env.local
npm run dev
```

Open [http://localhost:3001/en](http://localhost:3001/en) or [http://localhost:3001/tr](http://localhost:3001/tr).

Configure the backend origin through `NEXT_PUBLIC_API_URL`. It must contain the backend origin only, without `/v1`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

Never commit `.env.local`, access tokens, refresh tokens, API keys, or database dumps.

## Commands

```bash
npm run dev              # Development server on port 3001
npm run build            # Production build
npm run start            # Serve the production build on port 3001
npm run lint             # ESLint
npm run format           # Format source and documentation
npm run format:check     # Check formatting
npm run typecheck        # TypeScript strict check
npm test                 # Unit and component tests
npm run check            # All checks above in parallel (add -- --build for the build)
npm run e2e              # Playwright on its own ports; works while the dev server runs
npm run test:e2e         # Playwright as CI runs it (needs port 3001 free)
npm run i18n:check       # Verify en/tr message-key parity
npm run api:types        # Regenerate types from docs/openapi.json
```

Before committing a change, run at least:

```bash
npm run lint -- --max-warnings=0
npm run format:check
npm run typecheck
npm run i18n:check
npm test
npm run build
```

## Architecture

The application uses the App Router and route groups under `src/app/[locale]`:

```text
src/app/[locale]/(marketing)  Public sales and auth entry pages
src/app/[locale]/(app)        Authenticated POS workspace
src/app/[locale]/(admin)      Separate admin workspace and session
src/app/api                   Thin auth-cookie route handlers
src/features                  Feature components, hooks, schemas and API calls
src/components                Shared layout and UI components
src/lib/api                   Typed API client and generated OpenAPI types
src/lib/session               In-memory user/admin session managers
src/i18n                      Routing, locale detection and request configuration
messages/en.json              English translations
messages/tr.json              Turkish translations
tests/unit                    Unit and component tests
tests/e2e                     Playwright tests and mock backend
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for session boundaries, data flow, money handling, responsive behavior and backend integration rules.

## API and data rules

- The backend is the source of truth. The client never derives prices, roles, tenant identity or payment state as authority.
- Money travels as integer kurus and is formatted only at display time.
- Every feature endpoint has a custom hook under `src/features/<area>/hooks`.
- Bill mutations send `If-Match` with the rendered bill version and an `Idempotency-Key` per user intent. A retry reuses the same key.
- Cash payment requests explicitly send `cashSettlement`: `RETURN_CHANGE` or `KEEP_AS_CREDIT`.
- Server-returned bill responses update the TanStack Query cache; the client does not calculate payment balances locally.
- User and admin sessions use separate cookies, token managers, API paths and storage boundaries. Tokens are never stored in localStorage or sessionStorage.

## Internationalization and responsive design

Routes are always locale-prefixed: `/en/...` and `/tr/...`. User-facing copy belongs in both message files, which must keep identical keys.

The UI is mobile-first and supports the mandatory viewport matrix from `AGENTS.md`, from 320 px phones through tablet portrait/landscape and desktop. Touch targets are at least 44 px, primary POS actions are at least 48 px, and pages must not create horizontal overflow at 320 px.

## Authentication and backend configuration

The production session model keeps the rotating refresh token in an httpOnly cookie managed by thin Next.js route handlers and keeps the short-lived access token in memory. User and admin sessions are intentionally isolated.

The hosted backend must be configured by the deployment owner with the web origins in `CORS_ORIGINS`, the payment return page in `WEB_URL`, and the correct proxy setting in `TRUST_PROXY`. These backend settings are not edited from this repository.

## CI and deployment

GitHub Actions runs lint, formatting, typecheck, unit tests, i18n parity and the production build. Vercel is the deployment target through its Git integration; there is no separate deployment workflow in this repository.

Production domain setup, hosted smoke testing, DNS/HTTPS and backend environment configuration are intentionally deferred until the deployment owner provides the hosted environment.

## Project status

The current implementation includes the marketing site, authenticated POS flows, admin operations, responsive shells, Turkish/English localization, bill payment/change-credit handling, product images, reports, receipts-related hooks, barcode-related hooks and accessibility/performance passes.

Deferred or unverified items include hosted production smoke testing, production domain configuration, real provider deliveries/calls, and any future monitoring or analytics service. No hosted monitoring or analytics dependency is installed.
