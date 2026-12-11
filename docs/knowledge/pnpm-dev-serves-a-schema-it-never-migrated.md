---
summary: '`pnpm dev` applies no migrations, so a new column answers 500 `errorMissingColumn` until the back-e2e setup runs; a migration edited after it was applied locally is never replayed, so wipe.'
triggers:
  output:
    - 'errorMissingColumn'
    - 'column \"\w+\" of relation \"\w+\" does not exist'
---

# `pnpm dev` serves a schema it never migrated

Two ways the local Postgres will lie to you, both measured on `pragma` on
2026-09-15.

## A new migration is invisible to `pnpm dev`

`dev:api` boots the API against the cluster `scripts/local-postgres.sh` starts.
It applies no migrations. Nothing in the dev path does.

The only thing that applies them is `apps/pragma/test/setup-postgres.ts`, the
back-e2e setup, which drops the `public` schema and replays every `.sql` file in
order.

So after adding a migration, local development answers:

```
500  error: column "deezer_track_id" of relation "song" does not exist
     code: 42703 errorMissingColumn
```

until the back-e2e suite happens to run and applies it as a side effect. The
error names a column, not a missing migration, so it reads like a bug in the
code you just wrote.

**What to do:** run the back-e2e suite once after adding a migration
(`pnpm --filter @borso-app/pragma exec vitest run --project back-e2e`), or wipe
and let it rebuild (`pnpm --filter @borso-app/pragma run db:local:wipe`). Both
destroy local rows, which is why neither is wired into `dev`.

**Editing a migration the local database already applied does nothing,** and
the back-e2e suite does not save you this time. Drizzle's migrator records each
applied migration in its journal and only runs the ones after the last
recorded, so an edit to that file is never replayed. On PR #206 a fix round
changed a column of the not-yet-shipped migration 0020, and back-e2e failed on
the missing column with nothing pointing at the migration
(`implementation-fix-technical-01`). Wipe after editing a migration in place:
`pnpm --filter @borso-app/pragma run db:local:wipe`.

Note this is *not* what happens on a deploy — the Lambda applies migrations at
boot, and preview schemas are cloned. It is only the local dev path that skips
them.

## The dev API and back-e2e share one cluster

`scripts/local-postgres.sh start pragma` returns the same connection string to
both. There is one database.

The consequence bites when you use the test seed route by hand: a
`POST /api/__test/seed` against the running dev API while the back-e2e suite is
running calls `deleteAllDomainRows()` on the database that suite is using. Its
rows vanish mid-run and a test fails — in an unrelated file, with an assertion
that has nothing to do with seeding. It happened here in
`voting.controller.test.ts`, which passed in isolation immediately afterwards.

**What to do:** treat a back-e2e failure that passes in isolation as a
collision, not a flake, and check whether anything touched the database while
it ran. Do not seed by hand during a suite.

Related: [`local-postgres-without-docker`](./local-postgres-without-docker.md)
for how the cluster is started at all, and
[`a-timeout-under-parallel-gates-is-not-a-regression`](./a-timeout-under-parallel-gates-is-not-a-regression.md)
for the other shape of "the suite failed because of what was running beside it".
