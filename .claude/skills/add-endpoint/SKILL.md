---
name: add-endpoint
description: Connect a backend endpoint to the web client, or refresh the OpenAPI snapshot. Use when adding or changing an API hook, query key, API type, MSW handler or mock backend route, or when an endpoint is missing from docs/openapi.json.
---

# Connect a backend endpoint

Follow "Adding or changing an endpoint" in `AGENTS.md`. This skill adds the details.

## If the endpoint is missing from the snapshot

1. Search the route in `../POSBackend/apps/gateway/src` to see whether the backend already has it.
2. If it does, the snapshot is old. It must come from a running backend at a known commit:
   `GET http://localhost:3000/docs-json`. If the backend is not running, ask the user to start it.
3. Replace `docs/openapi.json`, format it with Prettier, run `npm run api:types`, and update the date and
   commit in `docs/openapi.README.md`. Commit this separately from the feature.
4. If the backend does not have it, stop and report the gap.

## Checklist

- [ ] Request, response, roles and every documented error status read from `docs/openapi.json`
- [ ] No tenant id, role, price or computed total sent to the backend
- [ ] `Idempotency-Key` made once per user intent and reused on retry; `If-Match` uses the rendered version
- [ ] Key contains the business slot and every query parameter
- [ ] Returned object seeded into the cache, then the `all` prefix invalidated
- [ ] `403`, `409` and `503 FEATURE_DISABLED` have a designed, translated state where they can happen
- [ ] MSW handler and hook test; mock backend route if a screen uses it
- [ ] `en` and `tr` keys added together
