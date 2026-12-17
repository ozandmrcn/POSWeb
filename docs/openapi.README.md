<!--
  OpenAPI snapshot provenance for Web PLAN 3.1. This snapshot is the contract
  input for `npm run api:types`; keep it byte-stable between regenerations.
-->

# OpenAPI snapshot

- File: `docs/openapi.json` in this (web) repository.
- Source: `GET http://localhost:3000/docs-json` from the running backend
  monolith in non-production mode (Swagger title `POS SaaS API`).
- OpenAPI version: `3.0.0`; document `info.version`: `1.0`.
- Snapshot date: 2026-12-17.
- Backend commit hash at snapshot time:
  `11a7401`
  (`fix(order,ci): handle invoice outbox polling errors and log unhealthy monolith`).
  The backend working tree had uncommitted changes at snapshot time, so the
  snapshot reflects the running monolith code, not only that commit.

Regenerate types with `npm run api:types`, which writes
`src/lib/api/schema.d.ts` via `openapi-typescript`. To refresh the snapshot,
fetch `/docs-json` from a running backend, replace `docs/openapi.json`,
run Prettier on it, and update the date and hash above.
