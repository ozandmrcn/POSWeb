<!--
  OpenAPI snapshot provenance for Web PLAN 3.1. This snapshot is the contract
  input for `npm run api:types`; keep it byte-stable between regenerations.
-->

# OpenAPI snapshot

- File: `docs/openapi.json` in this (web) repository.
- Source: `GET http://localhost:3000/docs-json` from the running backend
  monolith in non-production mode (Swagger title `POS SaaS API`).
- OpenAPI version: `3.0.0`; document `info.version`: `1.0`.
- Snapshot date: 2026-12-24.
- Backend commit hash at snapshot time:
  `3b2b427`
  (`docs: describe the per-worker e2e databases in the agent guide`, branch `developing`, backend
  Phase 18 complete).
  The snapshot was fetched from `GET http://localhost:3000/docs-json` from the running backend
  monolith at this commit.

Regenerate types with `npm run api:types`, which writes
`src/lib/api/schema.d.ts` via `openapi-typescript`. To refresh the snapshot,
fetch `/docs-json` from a running backend, replace `docs/openapi.json`,
run Prettier on it, and update the date and hash above.
