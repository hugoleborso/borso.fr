---
summary: 'Aurora DSQL is not Postgres: no DROP COLUMN, no jsonb, no array columns, foreign keys only in `CREATE TABLE` or `NOT VALID`, one DDL per transaction, no partial indexes, no advisory locks, retries need `IF NOT EXISTS`, and `drizzle-kit generate` writes a `DROP NOT NULL` DSQL rejects or stops on a TTY prompt.'
triggers:
  paths:
    - 'apps/*/api/src/database/migrations/*.sql'
    - 'docs/features/*/*/plan/plan.md'
    - 'infra/cdk/src/internal/migration-runner/*.ts'
  commands:
    - 'drizzle-kit\s+generate'
    - '\bdb:generate\b'
  output:
    - 'Interactive prompts require a TTY'
    - 'transaction row limit exceeded'
    - 'datatype \w+ not supported'
    - 'unsupported ALTER TABLE'
    - 'multiple ddl statements not supported'
    - '(USING|WHERE) not supported for CREATE INDEX'
    - 'function pg_\w+ not supported'
    - 'unsupported mode\. please use CREATE INDEX ASYNC'
    - 'Found duplicate key while validating index'
    - 'exists but is INVALID'
    - 'dsql-lint'
---

# Aurora DSQL is not a drop-in for Postgres

DSQL ships a Postgres wire protocol, accepts most DML, and reads like
the real thing under `psql`. But its DDL and connection layers diverge
in ways drizzle-kit's default emission walks into face-first. This page
catalogues every divergence we hit while bringing `last-loop-lepin`
online so future apps don't re-discover them one CFN rollback at a
time.

## 1. No `jsonb` column type

Hitting:

```
datatype jsonb not supported
```

at migration time. DSQL only supports `text`/`json` (no `jsonb`); the
serverless storage layer doesn't have the same binary backing as RDS
Postgres.

**Adaptation:** store JSON as `text`, JSON.stringify at insert,
JSON.parse + zod-validate at read. See `editions.gpx` in
`apps/last-loop-lepin/api/src/edition/edition.schema.ts` + the
`rowToEdition` parser in `edition.repository.ts`.

## 2. `ALTER TABLE ADD CONSTRAINT` (foreign keys) is rejected

```
unsupported ALTER TABLE ADD CONSTRAINT
```

Drizzle-kit emits foreign keys as a final `ALTER TABLE ADD CONSTRAINT` block
at the bottom of each migration, with no `NOT VALID`, and DSQL refuses the
statement and rolls back.

AWS documents foreign keys as supported
([migration guide](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-postgresql-compatibility-unsupported-features.html),
read 2026-12-26): "Aurora DSQL supports foreign keys". Declare one in
`CREATE TABLE`, or add it with `NOT VALID` and then
`ALTER TABLE ASYNC ... VALIDATE CONSTRAINT`
([ALTER TABLE](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/alter-table-syntax-support.html)).
The same pages list triggers in PL/pgSQL, `DROP COLUMN` and
`ALTER COLUMN ... SET DEFAULT`, which the sections below record as refused on
the cluster of their date. Read the page, then try the statement on a preview,
before a design rests on a refusal written here.

**Adaptation:** this repository keeps no foreign key. Drop `.references()` from
the drizzle schemas, and hold the relation in the service layer (don't insert a
punch without a runner first). `scripts/gates/migration-sql-dsql-compat.gate.ts`
refuses `REFERENCES`.

## 3. Multi-DDL transactions are rejected

```
multiple ddl statements not supported in a transaction
```

`postgres-js`'s `sql.unsafe(<multi-statement>)` wraps a migration's
CREATE TABLE / CREATE INDEX / ALTER TABLE block in a single tx.
DSQL refuses.

**Adaptation:** the migration runner
(`infra/cdk/src/internal/migration-runner/statement-rewrites.utils.ts`) splits on
drizzle-kit's `--> statement-breakpoint` marker and runs each
statement in its own round-trip.

## 4. Partial reruns must use `IF NOT EXISTS`

If migration N succeeds halfway, the `_migrations` row isn't written,
and the retry restarts from statement 1 → `relation X already
exists`.

**Adaptation:** the migration runner rewrites `CREATE TABLE/INDEX/
SCHEMA` to inject `IF NOT EXISTS` so retries are idempotent. See
`makeIdempotent` in the runner.

## 5. `CREATE INDEX … USING <method>` is rejected

```
USING not supported for CREATE INDEX
```

DSQL only ships one storage backend; naming `btree` explicitly is
meaningless to its planner. drizzle-kit always emits `USING btree`.

**Adaptation:** the migration runner's `stripUsingClause` rewrite
removes the access-method clause.

## 6. Partial indexes (`CREATE INDEX … WHERE …`) are rejected

```
WHERE not supported for CREATE INDEX
```

We used a partial unique on
`(edition_slug, runner_slug, loop_index) WHERE voided_at IS NULL` to
support the void-then-re-punch flow. DSQL refuses the WHERE; a
non-partial unique on the same columns would block re-punch.

**Adaptation:** a second table whose primary key is the triple the
partial index covered, `loop_punch_claims` on `(edition_slug, runner_slug,
loop_index)`. The claim is inserted in the same transaction as the punch and
deleted in the same transaction as the void, which gives back both
properties the partial index had: a voided punch no longer counts, and a
second active punch is refused at write time. The first adaptation, from
May 2026 to October 2026, moved the rule into `validatePunchTiming` instead,
which held neither property; see
[`docs/dantotsus/a-voided-punch-still-held-its-loop.md`](../dantotsus/a-voided-punch-still-held-its-loop.md)
and [`docs/dantotsus/five-monkeys-at-a-three-seat-table.md`](../dantotsus/five-monkeys-at-a-three-seat-table.md).

## 7. `pg_advisory_lock` is not in the supported subset

```
function pg_advisory_lock not supported
```

We wanted advisory locks around schema migrations to serialise concurrent
custom-resource retries.

**Adaptation:** rely on CFN's single-invocation contract for serialisation
within one deploy, plus `INSERT ... ON CONFLICT (name) DO NOTHING` on
the `_migrations` table for belt-and-suspenders.

## 8. A cluster starts with only `admin`, so the runtime needs a role you create

Out of the box only the `admin` user exists, so only
`dsql:DbConnectAdmin` with `getDbConnectAdminAuthToken()` works.
`getDbConnectAuthToken()` needs a non-admin Postgres role mapped to the
caller's IAM principal.

**Adaptation (since PR #118):** the migration runner still connects as
`admin`. It creates one role per stage (`api_<schema>`, plus
`ai_reader_<schema>` when a reader is asked for) with `CREATE ROLE ...
WITH LOGIN`, grants it the stage's schema and tables, and maps each
Lambda role with `AWS IAM GRANT`. See
`infra/cdk/src/internal/migration-runner/database-role.utils.ts`.
`DsqlSchema.grantConnect()` attaches `dsql:DbConnect`, and the database
reader of `packages/shared/persistence/database/` signs with `getDbConnectAuthToken()` as
`DSQL_ROLE`. The history is in
[`docs/dantotsus/dsql-grant-mismatched-runtime-auth.md`](../dantotsus/dsql-grant-mismatched-runtime-auth.md).

## 9. IAM is per-cluster, not per-schema

`dsql:DbConnect` and `dsql:DbConnectAdmin` grant access to the entire
cluster. IAM cannot be narrowed to a single Postgres schema. Isolation
between stages comes from the per-stage role's grants (§8) and the
connection's `search_path`.

**Adaptation:** the per-stage schema (`pr_<n>` / `prod`) is set on the
connection via `connection: { search_path: schemaName }` in
`client.ts`. Application code never qualifies tables with a schema
prefix, so the search_path decides which schema an unqualified table
name resolves to.

## 10. `ALTER TABLE` only accepts a narrow subset of actions — no constraints, no DEFAULT, no SET/DROP NOT NULL

```
ALTER TABLE ADD COLUMN with constraint not supported
unsupported ALTER TABLE ALTER COLUMN ... SET NOT NULL statement
```

The [AWS DSQL `ALTER TABLE` syntax doc](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/alter-table-syntax-support.html)
lists exhaustively the actions allowed post-creation. Only these go
through:

```
ADD [COLUMN] [IF NOT EXISTS] column_name data_type [STORAGE ...]
ADD table_constraint_using_index           -- UNIQUE via an existing index, only
ALTER [COLUMN] ... SET STORAGE ...
ALTER [COLUMN] ... SET GENERATED ... | SET sequence_option | RESTART
ALTER [COLUMN] ... DROP IDENTITY
OWNER TO ...
RENAME COLUMN / CONSTRAINT / TABLE
SET SCHEMA
```

Everything else is rejected at runtime:
- `ADD COLUMN <type> NOT NULL` / `... DEFAULT <value>` / `... CHECK (...)`
  / `... UNIQUE` / `... PRIMARY KEY` / `... REFERENCES ...` — the
  supported syntax for `ADD COLUMN` carries *no constraint clause*.
- `ALTER COLUMN ... SET NOT NULL` / `... DROP NOT NULL`.
- `ALTER COLUMN ... SET DEFAULT` / `... DROP DEFAULT`.
- `ALTER COLUMN ... TYPE ...`.
- `ADD CONSTRAINT ...` (anything other than `UNIQUE USING INDEX`).
- `DROP COLUMN`.
- `DROP CONSTRAINT`.

The local Postgres under `pnpm dev` accepts all of the above without
complaint, which is exactly the trap — the back-e2e suite passes,
preview deploys fail. First observed on the preview deploy of PR #23
(`last-loop-lepin-pr-23`) on 2026-05-15 while migrating `loop_punches`
for the runner self-punch feature: the compact `ADD COLUMN source TEXT
NOT NULL DEFAULT 'admin'` failed, the obvious fallback `ALTER COLUMN
SET NOT NULL` failed too.

**Adaptation: design the schema so post-creation constraints are never
needed.** Constraints (NOT NULL, DEFAULT, CHECK, UNIQUE, PK) only live
on `CREATE TABLE` statements. For a column added by a later migration:

- The column stays nullable at the DB level forever; the app-level
  invariant carries the contract (drizzle write-side always provides a
  value; read-side narrows `string | null → 'admin' | 'self'` via a
  small helper like `narrowPunchSource` in `punch.repository.ts`).
- If a runtime default is needed on inserts that omit the column,
  carry it in the *drizzle write-side* (the service or the repository),
  not in the SQL schema. Drop `.notNull()` and `.default('x')` from the
  drizzle column declaration — keeping them would (a) lie about the DB
  state and (b) make every future `drizzle-kit generate` emit an
  `ALTER COLUMN SET NOT NULL` that DSQL rejects.

**Making a column nullable is a drop and a recreate.** `drizzle-kit generate`
writes `ALTER TABLE … ALTER COLUMN … DROP NOT NULL` for a column whose
`.notNull()` was removed, and DSQL rejects it like `SET NOT NULL` (observed on
PR #493 for `shotgun_requests.account_id`). No production table held rows yet,
so `apps/last-loop-lepin/api/src/database/migrations/0011_click_first.sql`
was rewritten by hand into `DROP TABLE IF EXISTS` then `CREATE TABLE` with
the new shape, one statement per breakpoint, and also empties the claim
tables whose rows pointed at the dropped requests (measured, read
2026-12-15). On a table with production rows that recipe loses data. Create
a new table, copy the rows, and switch the code to it instead (inferred).

For the worked example see commits `20bbed6` (the §10 trap surfacing
when the first fallback failed) and the follow-up that strips
`.notNull().default()` from `loopPunchesTable.source` in
`apps/last-loop-lepin/api/src/punch/punch.schema.ts`. The migration
keeps the two statements `ADD COLUMN source text` and `UPDATE … SET
source = 'admin'` so a re-deploy on an existing cluster doesn't leave
old rows visibly NULL on the read side either.

## 11. Non-primary indexes must use `CREATE INDEX ASYNC`

```
unsupported mode. please use CREATE INDEX ASYNC
```

Aurora DSQL refuses vanilla `CREATE INDEX` / `CREATE UNIQUE INDEX` and
demands the `ASYNC` keyword. Non-primary indexes are built
asynchronously to keep schema changes online: `CREATE INDEX ASYNC`
returns a `job_id` immediately and the build runs in the background,
tracked in the `sys.jobs` system view. The AWS grammar is
`CREATE [UNIQUE] INDEX ASYNC [IF NOT EXISTS] name ...` — `ASYNC` slots
between `INDEX` and `IF NOT EXISTS`. See the [AWS docs page on
asynchronous indexes](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-create-index-async.html).

drizzle-kit emits standard `CREATE INDEX` with no awareness of DSQL's
requirement, the same way it emits `USING btree` (§5) and lacks
`IF NOT EXISTS` (§4).

**Adaptation:** the migration runner's `asyncifyIndex` rewrite in
`infra/cdk/src/internal/migration-runner/statement-rewrites.utils.ts` injects `ASYNC` at
the position the AWS grammar demands. It composes with `makeIdempotent`
(§4) and `stripUsingClause` (§5) so a single drizzle-kit-emitted
`CREATE INDEX "foo" ON "t" USING btree ("col")` arrives at DSQL as
`CREATE INDEX ASYNC IF NOT EXISTS "foo" ON "t" ("col")`. First observed
on the preview deploy of PR #26 (`pragma-pr-26`) on 2026-05-21: the
`setlist_entry_setlist_id_position_idx` and
`transition_comment_ordered_pair` indexes in pragma's `0000_initial.sql`
migration triggered the CFN rollback.

**A build can fail after the statement succeeds.** `CREATE UNIQUE INDEX ASYNC`
over rows that already break it returns a `job_id`, and the job then ends
`failed` with `Found duplicate key while validating index for UCVs`. DSQL
leaves the index `INVALID` and, for a unique one, still enforces it on new
writes. Since the PR #193 kaizen the migration runner (`index-build-wait.ts`)
polls `SELECT status, details FROM sys.jobs WHERE job_id = $1` until the job
is `completed` or `failed`, fails the deploy on `failed` or after 240 s, and
checks `pg_index.indisvalid` when `IF NOT EXISTS` returns no job. The fix for a
failed build is the one AWS gives: remove the duplicate rows, `DROP INDEX`,
deploy again. `sys.jobs` drops finished jobs after 30 minutes, so read it
promptly. AWS documents a `sys.wait_for_job(job_id)` procedure as well; the
runner polls `sys.jobs` instead because the pages describe the procedure
without an example of how it is called.

**A drop must not meet a pending build.** The runner submits a batch's builds
together and settles them at the end, because one build on an empty table takes
15 to 20 s. A `DROP TABLE` of an indexed table, or a `DROP INDEX` of a pending
index, is the exception. The [AWS page on asynchronous
indexes](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-create-index-async.html),
read on 2026-11-30, says `DROP INDEX` "Cancels an in-progress index build job".
It says nothing of a `DROP TABLE` over a pending build. On
2026-11-29 a fresh pragma preview that sent `0027`'s `DROP TABLE "sketch_lane"`
over `0026`'s pending build on `sketch_lane.song_id` failed with
`column "song_id" does not exist`. Since then `apply-migrations.ts` settles
every pending build before such a drop. Each attempt, a concurrency retry
included, also starts by waiting for the schema's builds that `sys.jobs` still
lists as `submitted` or `processing`, read from its `object_name`
(`<schema>.<index>`). `ALTER TABLE ... ADD COLUMN` over a pending build passed
in the same replays. See
[`docs/dantotsus/a-table-dropped-while-its-index-was-still-building.md`](../dantotsus/a-table-dropped-while-its-index-was-still-building.md).

## 12. `drizzle-kit generate` stops on a create-or-rename prompt without a TTY

When a schema change adds tables in the same run that drops others,
drizzle-kit 0.31 asks, for each new table, `Is <name> table created or renamed
from another table?` (wording read from its `bin.cjs`). An agent's shell has no
TTY, so `pnpm db:generate` stops with `Interactive prompts require a TTY
terminal` (observed on PR #493). Running it under `script -qec 'pnpm
db:generate' /dev/null` with carriage returns piped in accepts the first
choice, which is "create", and got through (observed on PR #493). Read the
generated SQL afterwards: an answer you did not choose can turn a rename into
a drop and a create.

In `apps/pragma` the command cannot tell whether the schema moved. Its
migrations are numbered by hand and `migrations/meta` was never committed, so
drizzle-kit finds no snapshot and writes the whole schema as a new
`0000_<name>.sql` beside a new `meta/` folder, on a tree with no schema change
(observed on PRs #89 and #546). Delete both, and write the next numbered `.sql`
by hand. `git ls-files 'apps/*/migrations/meta/*'` lists the apps that do hold
a snapshot.

## 13. No array column types

`@aws/dsql-lint` 0.2.22 refuses a `text[]` column with its `array_type` rule,
saying DSQL does not support array types (measured 2026-12-19 on
`scripts/dsql-migration-corpus/text-array.sql`). Better Auth's OAuth provider
schema declares `text[]` columns such as `redirectUris`, and this rule caught
them while the local checker passed them
([ADR-2026-12-19T1235](../adr/2026-12-19T1235-aws-dsql-lint-gates-migrations.md)).
DSQL's own error text for an array column has not been observed here.

**Adaptation:** the same as §1. Store the list as `text` holding JSON, through
the `jsonText` custom column of the shared account-handling schema, and parse
it with zod at read.

## 14. Which gate catches what

Two gates read every migration, in pre-commit and in CI
([ADR-2026-12-19T1235](../adr/2026-12-19T1235-aws-dsql-lint-gates-migrations.md)).
`scripts/check-migration-sql-dsql-lint.ts` runs AWS's `@aws/dsql-lint` and mutes
`index_async` and `index_using`, because the migration runner adds `ASYNC` and
strips `USING` (§5, §11). `scripts/gates/migration-sql-dsql-compat.gate.ts` holds what
AWS's linter passes. Measured on 2026-12-19 with `@aws/dsql-lint` 0.2.22:

| Form | Section | `@aws/dsql-lint` rule | Local checker |
|---|---|---|---|
| `jsonb` column | §1 | passes it | refuses |
| `ALTER TABLE … ADD CONSTRAINT … FOREIGN KEY` | §2 | `foreign_key_not_valid` | refuses (`REFERENCES`) |
| inline `REFERENCES` in `CREATE TABLE` | §2 | passes it | refuses |
| two DDL statements in one breakpoint chunk | §3 | passes it | refuses |
| `CREATE INDEX … USING` | §5 | `index_using`, muted | passes it |
| `CREATE INDEX … WHERE` | §6 | passes it | refuses |
| `pg_advisory_lock` | §7 | passes it | passes it |
| `ADD COLUMN … NOT NULL` or `DEFAULT` | §10 | `add_column_constraint` | passes it |
| `ALTER COLUMN … SET NOT NULL` | §10 | `at_unsupported_alter_column_set_not_null` | passes it |
| `ALTER COLUMN … DROP NOT NULL` | §10 | passes it | refuses |
| `ALTER COLUMN … SET` or `DROP DEFAULT` | §10 | passes it | refuses |
| `ALTER COLUMN … TYPE` | §10 | `at_unsupported_alter_column_set_type` | passes it |
| `ADD CONSTRAINT … UNIQUE` | §10 | `at_unsupported_add_unique` | passes it |
| `DROP COLUMN` | §10 | passes it | refuses |
| `CREATE INDEX` without `ASYNC` | §11 | `index_async`, muted | passes it |
| array column (`text[]`) | §13 | `array_type` | passes it |
| `SERIAL` | none | `serial_type` | passes it |
| `CREATE TRIGGER` | none | `unsupported_create_trigger` | passes it |
| `CREATE TEMPORARY TABLE` | none | `temp_table` | passes it |

Each row is a file in `scripts/dsql-migration-corpus/`, whose header declares
both verdicts, and the two suites beside the scripts hold them. After an
`@aws/dsql-lint` upgrade, run those suites, then delete each local check whose
form AWS's linter now refuses. `pg_advisory_lock` has never appeared in a
migration here and stays unchecked.

## 15. One `DROP SCHEMA ... CASCADE` deletes every table's rows in one transaction

The teardown of `pragma-pr-532` failed on 2026-12-20 with `transaction row
limit exceeded` from `DROP SCHEMA IF EXISTS "pr_532" CASCADE`, and the stack
stayed `DELETE_FAILED` (measured, `preview` and `cleanup-orphans` runs of
PR #532). The same schema had been filled one table per transaction, by the
clone's `INSERT ... SELECT` and the account copy migrations, so no single
table was over the cap (inferred: each of those writes committed). The sum of
all its tables was. The migration runner now drops each table in its own
statement before the schema, so a drop never holds more rows than the
largest table already did.

`@aws/dsql-lint` 0.2.22 answered `parse_error 'Expected: end of statement,
found: CONFLICT'` on `INSERT ... SELECT 'owner', ... ON CONFLICT DO NOTHING`
with no `FROM`. The same row written as `VALUES (...) ON CONFLICT DO NOTHING`
passed (measured by the `talos` agent of PR #532).

## Symptoms quick-table

If you see this error… | …it's this divergence

- `datatype jsonb not supported` → §1
- `unsupported ALTER TABLE ADD CONSTRAINT` → §2
- `multiple ddl statements not supported in a transaction` → §3
- `relation X already exists` on the second deploy → §4
- `USING not supported for CREATE INDEX` → §5
- `WHERE not supported for CREATE INDEX` → §6
- `function pg_advisory_lock not supported` → §7
- `not authorized to perform: dsql:DbConnect` or `dsql:DbConnectAdmin` → §8
- `ALTER TABLE ADD COLUMN with constraint not supported` → §10
- `unsupported ALTER TABLE ALTER COLUMN ... SET NOT NULL statement` → §10
- `unsupported mode. please use CREATE INDEX ASYNC` → §11
- `column "<x>" does not exist` on a fresh preview, where a later migration drops `<x>`'s table → §11
- a generated `ALTER COLUMN … DROP NOT NULL` in a migration → §10
- `Interactive prompts require a TTY terminal` from `pnpm db:generate` → §12
- `array_type` from `dsql-lint` → §13
- a `dsql-lint` or `migration-sql-dsql-compat.gate.ts` refusal, to see which gate owns a form → §14

## See also

- [`dsql-serverless-pricing-vs-aurora.md`](./dsql-serverless-pricing-vs-aurora.md)
  — pay-per-DPU model; idle clusters cost ~nothing on compute.
- [`docs/dantotsus/dsql-first-deploy-must-be-prod.md`](../dantotsus/dsql-first-deploy-must-be-prod.md)
  — historic ordering footgun; eradicated by `DsqlClusterStack`.
- [`docs/dantotsus/dsql-grant-mismatched-runtime-auth.md`](../dantotsus/dsql-grant-mismatched-runtime-auth.md)
  — §8 in detail.
