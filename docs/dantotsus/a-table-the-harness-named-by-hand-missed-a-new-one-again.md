---
date: 2026-12-11
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#490'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/banana-rush/test/setup-postgres.ts, apps/borsouvertures/test/setup-postgres.ts, apps/last-loop-lepin/test/setup-postgres.ts, apps/pragma/test/setup-postgres.ts, apps/skull-king/test/setup-postgres.ts, apps/talos/test/setup-postgres.ts, scripts/gates/coupled-lists.gate.ts]
time-to-detect: minutes
tags: [testing, database, gates, self-improvement-loop]
zone: apps/last-loop-lepin/test/setup-postgres.ts
weak-point: gate-measures-nothing
recurs: [a-table-the-harness-never-dropped-passed-the-first-run]
---

# A table the harness named by hand missed a new one, again

## User impact

No user saw it. An agent on PR #490 lost a fix round: the second back-e2e run
of last-loop-lepin failed with "relation runner_bib_claims already exists",
after the first run passed (friction log of the branch, `fix2`, 18:07).

## Causal chain

1. PR #490 added migration 0004, which creates `runner_bib_claims`.
2. `apps/last-loop-lepin/test/setup-postgres.ts:33` dropped nine tables named
   inside one `DROP TABLE` string. The new table was not among them.
3. The first run created it. The second run's replay hit its `CREATE TABLE`.

## Root cause of occurrence

Every back-e2e harness kept two hand-written lists of the tables a migration
creates, one to drop and one to truncate. Any new table had to be added to
both.

## Detection failure causes

The level-2 eradication of
[a-table-the-harness-never-dropped-passed-the-first-run](./a-table-the-harness-never-dropped-passed-the-first-run.md)
compared the lists in `scripts/gates/coupled-lists.gate.ts`, which runs at commit.
Agents never commit, and they run the suite before the session does. So the
check came after the cost. That entry already proposed removing the lists.

## Countermeasure

`fix2` added the table to the list in PR #490.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file. All six harnesses run
`DROP SCHEMA public CASCADE` then `CREATE SCHEMA public` before replaying the
migrations. `test/database-utils.ts` truncates every table `pg_tables` lists
in `public`. No list names a table, so none can miss one. Section 4 of
`scripts/gates/coupled-lists.gate.ts` is deleted, since nothing is left to compare.

The schema drop only ever reaches the harness's own database:
`scripts/local-postgres.sh` names it `<app>_test_<checkout>`, `dev:db` uses
`<app>_dev_<checkout>`, and CI points at a service container. No migration
runs `CREATE EXTENSION` or `CREATE SCHEMA` (read this session), so nothing
lived in `public` besides the migrated tables.

**Proof it can fail:** each of the six suites ran twice in a row with
`pnpm --filter @borso-app/<app> run test:e2e`, all green: banana-rush 56
tests, borsouvertures 43, last-loop-lepin 163, pragma 596, skull-king 75,
talos 306. On `main`, deleting `runner_bib_claims` from the drop string fails
the second run, as PR #490 measured.

**Library considered:** none. Resetting a schema is one Postgres statement.

**Found on the way:** two suites run back to back failed to start
borsouvertures' cluster, because its port 53456 sat inside Linux's ephemeral
range (32768-60999) and a TIME_WAIT socket of the banana-rush run held it
(`/proc/net/tcp`, measured by the agent). `scripts/local-postgres.sh` now
picks ports from 61000 to 64999, and restarts a cluster still listening on
its old port. Both suites then passed back to back.
