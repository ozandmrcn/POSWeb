<!--
  OpenAPI snapshot provenance for Web PLAN 3.1. This snapshot is the contract
  input for `npm run api:types`; keep it byte-stable between regenerations.
-->

# OpenAPI snapshot

- File: `docs/openapi.json` in this (web) repository.
- Source: generated offline from the built backend gateway with NestJS preview mode (Swagger title
  `POS SaaS API`), because no backend was running. The document builder is the one behind `/docs-json`;
  compare it with a running backend at the next refresh.
- OpenAPI version: `3.0.0`; document `info.version`: `1.0`.
- Snapshot date: 2026-12-24.
- Backend commit hash at snapshot time:
  `451963d`
  (merge of `developing`, backend Phase 19 complete). The build is from `6cd2637`; the commits after it
  only change docs.

Regenerate types with `npm run api:types`, which writes
`src/lib/api/schema.d.ts` via `openapi-typescript`. To refresh the snapshot,
fetch `/docs-json` from a running backend, replace `docs/openapi.json`,
run Prettier on it, and update the date and hash above.
