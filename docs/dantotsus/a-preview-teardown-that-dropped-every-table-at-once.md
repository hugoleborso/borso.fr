---
date: 2026-12-20
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: none (ported from borso-platform in 1aa979e74, 2026-05-01)
fix-commits: [self]
eradication-level: 1
eradication-paths: [infra/cdk/src/internal/migration-runner/index.ts]
time-to-detect: months
tags: [dsql, cdk, preview, migrations, pragma]
zone: infra/cdk/src/internal/migration-runner/index.ts
recurs: none (pragma-leftover-preview-schemas tracks OC001 conflicts and a skipped Delete, a different cause)
---

# A preview teardown that dropped every table at once

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Merge of PR #532, 2026-12-20 09:13 UTC | `pragma-pr-532` stuck in `DELETE_FAILED`, its schema `pr_532` still holding one of the ten schemas pragma's cluster allows | the preview stack and its schema gone |
| Every later `cleanup-orphans` run | the stack never retried | the leftover swept |

Measured: the `preview` run 50605548411 and the `cleanup-orphans` run
50605548419 both failed on `transaction row limit exceeded`, and
`aws cloudformation describe-stacks --stack-name pragma-pr-532` still says
`DELETE_FAILED` on 2026-12-20 17:30 UTC.

## Causal chain

- The teardown of `pragma-pr-532` failed and left the stack `DELETE_FAILED`.
  - Why? The Schema custom resource's Delete answered `transaction row limit exceeded`.
    - Why? One statement deleted every row of every table of `pr_532`, in one transaction.
      ```ts
      async function dropSchema(sql: postgres.Sql, schemaName: string): Promise<void> {
        await sql.unsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`); // ❌ every table in one transaction
      }
      ```
      - Why only now? PR #532 added copy migrations that wrote every pragma credential, passkey and grant into new `auth_` tables beside the legacy ones, on top of the rows the preview clones from prod. Each table was written in its own transaction and fit the cap. Their sum did not (inferred: the reader cannot count credential tables, and the visible tables total about 1,100 rows, measured with `scripts/db-read.sh`).
  - Why did nothing retry it? `cleanup-orphans.yml` lists stacks with `--stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE UPDATE_ROLLBACK_COMPLETE`, so a `DELETE_FAILED` stack is invisible to it.

## Root cause of occurrence

*Thought a `DROP SCHEMA ... CASCADE` is catalogue work that costs the same
whatever the schema holds, actually DSQL counts the rows it removes against
the per-transaction cap, so the drop of a schema is bounded by the sum of its
tables.*

`docs/knowledge/dsql-clone-from-prod.md` § Constraints inherited from DSQL:
"3,000-row cap per DML transaction. The runner ships a single `INSERT …
SELECT` per table without chunking." The clone was sized table by table. The
teardown was never sized at all.

## Detection failure causes

- **Typing and linter:** a SQL string carries no row count.
- **Unit tests:** the migration-runner double records query strings and holds no rows, so one drop and many drops looked the same.
- **CI on the pull request:** the teardown runs only after the merge, on the `preview` workflow's close event, when nothing can block.
- **Review:** the plan of PR #532 could not size the copy, because `scripts/db-read.sh` refuses credential tables (friction log, `plan`, 12:48).

## Countermeasure

`dropSchema` lists the schema's tables and drops each in its own statement,
then drops the schema. A drop never holds more rows than the largest table,
and every table was written in one transaction already, by the clone or by a
migration. Verified by `migration-runner.test.ts` › "Delete: drops each table
in its own statement before the schema", and the 47 runner tests pass.

The stuck stack still runs the old drop on a retry, so its cleanup is an
operator task, appended to `docs/operator-backlog/pragma-leftover-preview-schemas.md`.

## Eradication

**Type:** structural impossibility (level 1). No teardown statement covers
more than one table, so a schema whose tables each fit the cap always drops.

**Reference:** the commit adding this file.

```diff
 async function dropSchema(sql: postgres.Sql, schemaName: string): Promise<void> {
+  for (const tableName of await listTablesInSchema(sql, schemaName)) {
+    await sql.unsafe(`DROP TABLE IF EXISTS "${schemaName}"."${tableName}"`);
+  }
   await sql.unsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
 }
```

**Proof it can fail:** with `index.ts` stashed back to the one-statement drop,
the new test failed: `× Delete: drops each table in its own statement before
the schema` (1 failed, 33 passed). With the change, 34 of 34 passed.

**Rejected:** adding `DELETE_FAILED` to the `cleanup-orphans` filter. A retry
reruns the stack's own deployed runner, which for `pragma-pr-532` still holds
the one-statement drop, so the job would turn red on every pull request close
until the operator acts.

**Similar instances:** `grep -rn "CASCADE" infra/cdk/src` prints only this
drop. `dropLeftoverOfFailedCreate` calls the same `dropSchema`, so a leftover
of a failed Create gets the same per-table drop.
