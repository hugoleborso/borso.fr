# Migration runner: a drop waits for the index builds it meets

Since PR #430, no pragma preview created from scratch deploys. The schema step fails with `column "song_id" does not exist` (measured in PR #436's preview runs 46279243016 and 46280335009). The root cause analysis is [`docs/dantotsus/a-table-dropped-while-its-index-was-still-building.md`](../../../../dantotsus/a-table-dropped-while-its-index-was-still-building.md).

The smallest change is in `infra/cdk/src/internal/migration-runner/`. No app's migrations change. Nothing a person sees on a site changes, except that the preview opens.

## Assertions

1. A pragma preview created from scratch deploys. Its schema replays every migration production applied, `0026_inspirations_and_sketches.sql` then `0027_compositions.sql` included.
2. Before the runner sends a `DROP TABLE` of a table that a submitted, unsettled index build is on, it settles every pending build and records every migration already submitted. The same holds for a `DROP INDEX` of an index whose build is pending.
3. Any other statement keeps the batch. Builds are submitted together and settled at the end, so a fresh pragma replay stays under the 240 s the runner waits for builds.
4. A concurrency retry after `0027`'s drop resumes after `0026`, because `0026` is recorded before the drop runs. Before it sends anything, each attempt waits for the builds of its schema that `sys.jobs` lists as `submitted` or `processing`. So a retry never drops a table over a build an earlier attempt submitted.
5. A drop that names no pending build, such as `0029`'s `DROP TABLE "study"`, waits for nothing.

## Data shape

- `IndexBuild { indexName, tableName }`, read from a rewritten `CREATE [UNIQUE] INDEX ASYNC` statement.
- `DroppedRelations { kind: 'table' | 'index', names }`, read from a `DROP TABLE` or `DROP INDEX` statement, with comments masked.
- `InFlightIndexBuild { jobId, indexName }`, selected from `sys.jobs` rows (`job_id`, `status`, `job_type`, `object_name`) whose type is `INDEX_BUILD`, whose status is `submitted` or `processing`, and whose `object_name` starts with `<schema>.`.
- `SubmittedMigration { name, statements: SubmittedStatement[] }`, where `SubmittedStatement { statement, rows }` keeps the `job_id` rows DSQL returned.

## Not covered

- `ALTER TABLE` over a pending build. Nine `ADD COLUMN` statements passed over pending builds in the failing replays (inferred from the replay reaching `0027`).
- The format of `sys.jobs.object_name`. `<schema>.<index>` is taken from the AWS page's example (`public.nt2_c1_idx`), not measured on this cluster.
- Which statement DSQL refused. The runner's log group was deleted with the rollback. The fixing pull request's own fresh pragma preview is the test.
