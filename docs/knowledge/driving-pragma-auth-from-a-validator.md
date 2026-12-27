---
summary: 'Driving pragma from a validator: the seeded logins, ids that change on every seed, the `pragma.session-seen` localStorage marker a cookie alone lacks, a fresh rate-limit bucket per `X-Forwarded-For`, and why claims about stored passkeys belong in back-e2e.'
triggers:
  paths:
    - 'docs/features/pragma/*/validation/**'
  commands:
    - 'localhost:\d+/api/auth'
    - '/api/auth/login'
    - 'localhost:\d+/(setlists|catalog|sessions|songs)/[0-9a-f]{8}-'
  output:
    - '"error":\s*"rate-limited"'
---

# Driving pragma's sign-in flows from a validator

_Last verified: 2026-09-18, against the PR #107 dev server, by the
visual-validation run committed under
`docs/features/pragma/password-recovery-with-the-band-password/validation/`._

Three things about pragma's authentication that a validator meets the first
time it tries to exercise it, and that neither the spec nor the tooling
says.

## Start from a seeded database

`pnpm dev` now migrates the dev database and seeds the preview fixture, so
the members `hugo`, `lea`, `marc` and `sarah` sign in with
`pragma-preview`, which is also the band password. Before that fix it
served an empty schema; see
[`pnpm-dev-served-an-empty-database.md`](../dantotsus/pnpm-dev-served-an-empty-database.md).
The fixture route, if you need to reseed mid-run, is
`POST /api/__test/seed`, not `/api/test/seed`. Each `pnpm dev` wipes and
reseeds, so a run that changes passwords leaves nothing behind for the
next one.

The fixture holds an inspiration whose author was deleted, which shows
"former member". `POST /api/__test/seed?practice=today` also adds a practice
dated today with three songs, whose action row is crowded. It is opt-in
because a practice today counts toward every member's flame and would erase
Hugo's seeded open-today flame. The validators of PR #381 had neither.

The fixture draws every id with `randomUUID()`, so an id copied from one
run is a 404 in the next. PR #249's migration brief listed routes such as
`/setlists/cb929e7b-…` from an earlier run, and the subagent lost a round
finding that out. Resolve each route through the API after signing in, for
example the first setlist from `GET /api/setlists`, and never paste an id
into a brief.

## A cookie alone still lands on /login

`POST /api/auth/login` takes `{ "username": ..., "password": ... }`. A body
with `name` answers 400 without naming the field, as a validator of PR #526
found (`usernameSchema` in `apps/pragma/api/src/auth/credentials.schema.ts`).

Signing in through `POST /api/auth/login` sets the session cookie, but the site
also reads a `localStorage` marker, `pragma.session-seen` set to `1`
(`apps/pragma/site/src/lib/session-marker.adapter.ts`). Without it every page
redirects to `/login`. Sign in through the form, or set the marker on the
origin before opening a page. An auditor on PR #216 lost a run to this.

## The rate limiters key on the address

Sign-in allows five failures per quarter-hour and recovery three per hour,
both counted per hash of the client address in the `auth_attempt` table.
The address comes from `readClientAddress`, never from a request header, so
sending a different `X-Forwarded-For` per case no longer buys a fresh
bucket. This entry used to recommend exactly that, which was the bypass
[the dantotsu](../dantotsus/rate-limits-keyed-on-a-header-the-client-writes.md)
closed. On a preview the address is the one API Gateway saw, and on
`pnpm dev` there is no Lambda event, so every local request shares one
`unknown` bucket.

A browser run that walks every error case therefore locks itself out after
the third wrong band password. Reset the buckets between cases with
`POST /api/__test/rate-limits/reset`, which exists wherever
`ALLOW_TEST_SEED=1` mounts the fixture routes: `pnpm dev` and every preview,
never prod. Restarting `pnpm dev` no longer clears them, because they live in
the database rather than in the process; reseeding does not clear them
either.

## Passkeys in the browser need a virtual authenticator

`agent-browser` has no WebAuthn command. A CDP virtual authenticator signs
the ceremony, as [a-passkey-screen-through-a-cdp-virtual-authenticator](./a-passkey-screen-through-a-cdp-virtual-authenticator.md)
says. A claim about stored rows, such as "a member's passkeys survive a
recovery", still belongs in back-e2e: insert a `member_passkey` row through
the repository, perform the action, and assert the row is still there.
`auth.controller.test.ts` does exactly that.

## Proving one named test ran

The back-e2e suite prints counts only. To show a specific case executed
without a second full run of about two and a half minutes, run it alone:

```sh
cd apps/pragma && DATABASE_URL=$(../../scripts/local-postgres.sh start pragma) pnpm exec vitest run --project back-e2e -t "accepts a new password equal to the old one"
```
