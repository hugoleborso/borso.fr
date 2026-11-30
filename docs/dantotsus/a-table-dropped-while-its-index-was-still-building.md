---
date: 2026-11-30
introduced-at: conception
detected-at: ci
severity: high
related-pr: '#430'
fix-commits: [self]
eradication-level: 1
eradication-paths: [infra/cdk/src/internal/migration-runner/apply-migrations.ts, infra/cdk/src/internal/migration-runner/index-build-barrier.utils.ts, infra/cdk/src/internal/migration-runner/index-build-wait.ts, infra/cdk/test/unit/helpers/migration-runner-mock.ts]
time-to-detect: hours
tags: [dsql, cdk, deploy, preview, migrations, pragma]
zone: infra/cdk/src/internal/migration-runner/index.ts
weak-point: gate-measures-nothing
recurs: none (an-index-build-nobody-waited-for never waited on a build; here the runner waited, but after a later statement had already met the build)
---

# A table dropped while its index was still building

## User impact

No pragma pull request could get a preview. The operator could not validate PR #436, a logo change with no migration, on its preview.

| | Seen | Expected |
| --- | --- | --- |
| A pragma preview built from scratch | CloudFormation answers `CREATE_FAILED App/Db/Schema/Default ... column "song_id" does not exist` and rolls the stack back | The schema replays production's migrations and the preview opens |

Measured in the PR #436 preview runs 46279243016 and 46280335009, four attempts on 2026-11-29 and 2026-11-30. CloudWatch shows each attempt as one Lambda invocation that errored: four lasted 1.66 to 1.80 s and the first 11.2 s, a difference nothing left explains (measured with `aws cloudwatch get-metric-statistics` on the five `pragma-pr-436-AppDbMigrationRunner*` functions). The runner's log groups were deleted with the rollback, so the failing statement was never read.

## Causal chain

- The preview's schema resource failed with `column "song_id" does not exist`, 1.7 s after the runner started.
  - The runner sent `0027_compositions.sql`'s `DROP TABLE IF EXISTS "sketch_lane"` while `0026`'s build of `sketch_lane_song_idx ON sketch_lane (song_id)` was still pending, and the run failed there (inferred: the error is a bare Postgres message, so a statement threw it, not the runner's `sys.jobs` check; only `0027` removes `song_id`, and a build on an empty table takes 15 to 20 s per PR #430's measure).
    - Since PR #430, a fresh preview replays every migration production applied, 127 statements for pragma with 39 index builds, in one batch.
      - `applyMigrations` sent every statement of every pending migration first, and settled the builds only afterwards.

        ```ts
        for (const migration of selectPendingMigrations(migrations, appliedNames)) {
          for (const statement of splitStatements(migration.sql)) {
            statements.push({ statement, rows: await sql.unsafe(statement) }); // ❌ a drop runs over a build still pending
          }
        }
        for (const { name, statements } of submittedMigrations) { /* settle, then record */ }
        ```

        - PR #429's preview had waited on each build before the next statement, and passed the 240 s limit. PR #430 batched the waits to get back under it. Its commit names the dropped property: "a later migration in the batch now runs while an earlier migration's index is still building." It judged that harmless.
  - PR #436 was the first pragma preview created from scratch after PR #430 merged (inferred from the preview runs listed by `gh api .../actions/runs`). PR #430's own pragma preview updated an existing stack in place, and its schema did not replay (measured: run 46212883433 shows `UPDATE_COMPLETE` with no schema event).

## Root cause of occurrence

*Thought an asynchronous index build touches nothing but its own index, so a later statement can run over it. Actually a statement that drops the built index or its table meets the pending build. DSQL answers with the build's own error (inferred), and a dropped build ends cancelled, which the runner then fails as a build that failed.*

[*Asynchronous indexes in Aurora DSQL*](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-create-index-async.html), read on 2026-11-30, says "`DROP INDEX` Cancels an in-progress index build job" and that `sys.wait_for_job` "ensures that subsequent DDL and DML operations target the newly created index". The same page lists a `DROP` job type that ran for 22 s, so a drop is itself asynchronous. The page does not say what a `DROP TABLE` does to a pending build on that table.

`CREATE INDEX ASYNC` "doesn't introduce locks", which is what made batching look safe. The lack of a lock is why nothing stopped the drop.

## Detection failure causes

- **CI (tests):** the runner's SQL double answered every `sys.jobs` poll with `completed` and accepted every drop. A build had no state between two statements, so no test could see the order in which a drop and a build met.
- **Preview of PR #430:** the pragma preview of the pull request that introduced the defect updated an existing schema. Only a preview created from scratch replays `0026` and `0027` together.
- **Review:** the commit message named the dropped property. No migration in the repository was checked against it. A `grep` for `DROP TABLE` over the migrations finds `0027` in one line.
- **Monitoring:** the runner's log group is deleted with the stack on rollback. The failing statement could not be read after the fact.

## Countermeasure

`applyMigrations`, now in `apply-migrations.ts`, checks each statement before it sends it. When the statement drops a table that a pending build is on, or drops a pending index, the runner first settles every pending build and records every migration already submitted. Then it sends the drop. Other statements keep the batch, so a fresh pragma replay waits twice, once at `0027` and once at the end. That is about 20 s each going by PR #430's measure of a batch (inferred), far under the 240 s limit.

Recording the earlier migrations at that point also closes a second path. A concurrency retry restarts `provisionSchema`. Under PR #430 it would have replayed `0026`'s `CREATE INDEX ... ON sketch_lane (song_id)` over `0027`'s `sketch_lane`, which has no `song_id`, because nothing was recorded yet (inferred from `runRetryingConcurrencyConflicts`). It now resumes after `0026`.

The in-memory list of pending builds does not survive that retry. Round 1 of the technical validation found the case. Attempt 1 drops and recreates `sketch_lane`, submits `sketch_lane_composition_idx`, then hits a concurrency conflict. Attempt 2 starts with an empty list and sends `0027`'s drop over that build. So each call of `applyMigrations` now starts with `settleInFlightIndexBuilds`. It reads `SELECT job_id, status, job_type, object_name FROM sys.jobs` and waits for every `INDEX_BUILD` of the schema still `submitted` or `processing`. On a first attempt the schema has none, so it costs one query. On the fake `sql`, without that step the retry fails with `column "composition_id" does not exist`. The `<schema>.<index>` format of `object_name` comes from the AWS page's example and was not measured on the cluster.

Verified with `migration-runner-clone.test.ts`, which replays `0026` then `0027` into a fresh preview. The SQL double now keeps a build pending until a poll sees it end, and refuses a drop over a pending build with the message the previews got.

Not verified locally: which statement DSQL refused, and whether it refuses `DROP TABLE` itself or the next DDL on the table. The preview of the fixing pull request, `pragma-pr-<n>`, is created from scratch and is the real test.

## Eradication

**Type:** structural impossibility (level 1). The runner cannot send a `DROP TABLE` or `DROP INDEX` over a build it submitted without settling that build first, and no attempt starts while a build of its schema is in flight.

**Reference:** the commit adding this file.

```diff
     for (const statement of splitStatements(migration.sql)) {
+      const submitted = [...unrecorded.flatMap((pending) => pending.statements), ...unsettled];
+      const isBuildBarrier = isDropOfPendingBuild(statement, submitted.map((pending) => pending.statement));
+      if (isBuildBarrier) {
+        await settleAndRecord(sql, schemaName, unrecorded, indexBuildDeadline);
+        await settleStatements(sql, schemaName, unsettled, indexBuildDeadline);
+        unrecorded = [];
+        unsettled = [];
+      }
       unsettled.push({ statement, rows: await sql.unsafe(statement) });
```

`isDropOfPendingBuild` in `index-build-barrier.utils.ts` reads the index and table of each build and the relations a drop names, quoted, schema-qualified or listed. It has 100% coverage and a 100% mutation score. The SQL double in `test/unit/helpers/migration-runner-mock.ts` now holds a build pending until a poll ends it, so every future runner test sees the order of drops and builds.

Not covered: an `ALTER TABLE` on a table with a pending build. Nine `ADD COLUMN` statements of pragma's `0002` to `0021` ran over pending builds in the failing replays and passed (inferred from the replay reaching `0027`). A rename was never tried.

**Proof it can fail:** with `main`'s `index.ts` restored over the fix, the replay test fails with the previews' message.

```
 FAIL  test/unit/migration-runner-clone.test.ts > ... > replays 0026 then 0027 into a fresh preview by settling the sketch_lane build before the drop
Error: column "song_id" does not exist
 FAIL  test/unit/migration-runner.test.ts > ... > Create: settles a build before a later statement drops that index, and polls it once
Error: column "title" does not exist
      Tests  2 failed | 37 passed (39)
```

**Similar instances:** `grep -rn -i "DROP \(TABLE\|INDEX\)" apps/*/api/src/database/migrations/*.sql` finds two. `pragma/0027` drops `sketch_lane`, which `0026` indexes: the defect. `pragma/0029` drops `study`, whose only index is its primary key, so no build is pending. banana-rush, borsouvertures, last-loop-lepin, skull-king and talos have none. [`dsql-postgres-compat-gaps.md`](../knowledge/dsql-postgres-compat-gaps.md) §11 now says a drop waits for the builds it meets.
