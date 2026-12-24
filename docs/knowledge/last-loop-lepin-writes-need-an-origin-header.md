---
summary: 'Last Loop Lépin answers a POST, PUT, PATCH or DELETE with `403 {"error":"origin rejected"}` unless its `Origin` header is one `ALLOWED_ORIGIN` lists, so a `curl` sent straight to the API port sends `-H "Origin: http://localhost:5173"`.'
triggers:
  output:
    - 'origin rejected'
---

# A write to the Last Loop Lépin API needs the site's Origin

The API refuses a state-changing request whose `Origin` header is not in
`ALLOWED_ORIGIN`. It answers `403 {"error":"origin rejected"}` before it reads
the session. A browser sends the header on its own. `curl` sends none, so the
request is refused even with a valid session cookie.

On PR #507's sweep, the `visual-validator` agent seeded runners with
`curl POST /api/shotgun-requests` and got `origin rejected` until it added the
header (measured, its friction line of 2026-12-15 19:20).

- The rule is `isRequestOriginRejected` in
  `apps/last-loop-lepin/api/src/auth/auth.core.ts`. It applies to the methods
  in `STATE_CHANGING_METHODS`. A `GET` passes without the header.
- `pnpm dev:api` sets `ALLOWED_ORIGIN` for the local site. The Vite proxy gives
  every request the `Origin` of the site's usual port
  (`packages/shared/build/local-api-proxy.config.ts`), so a write sent to the
  URL `scripts/dev-server.sh` printed passes, whatever port it is on. A write
  sent to the API port directly still needs the header.
- The back-end e2e setup deletes `ALLOWED_ORIGIN`
  (`apps/last-loop-lepin/test/setup-postgres.ts`), and an unset list lets
  every origin through. A test there never meets this refusal.

```bash
curl -s -X POST http://localhost:5173/api/shotgun-requests \
  -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -b "$COOKIE_JAR" -d '<payload>'
```
