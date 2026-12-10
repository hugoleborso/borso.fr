---
date: 2026-08-15
introduced-at: conception
detected-at: ci
severity: medium
related-pr: '#49'
fix-commits: [450e82316d, self]
eradication-level: 1
eradication-paths: [infra/cdk/src/internal/migration-runner/index.ts, infra/cdk/src/internal/migration-runner/pending-migrations.utils.ts]
time-to-detect: one preview deploy
tags: [dsql, cdk, preview, migrations, clone]
zone: infra/cdk/src/internal/migration-runner
---

# A preview schema that could be created but never updated

## User impact

Every preview deploy of PR #49 failed once PR #50 merged, though nothing in
PR #49 touched the database. The stack reached `UPDATE_ROLLBACK_FAILED` and
needed manual attention. Production had deployed the same migration minutes
earlier and succeeded.

| | Seen | Expected |
| --- | --- | --- |
| Preview deploy of PR #49 | `Message returned: column "family" of relation "instrument" does not exist`, then a failed rollback | the preview deploys with production's current data |

## Causal chain

- The preview deploy failed and could not roll back.
  - Aurora DSQL rejected the clone's
    `INSERT INTO pr_49.instrument (id, is_harmonic, family) SELECT … FROM pragma.instrument`.
    - The INSERT's column list came from the source, `pragma.instrument`, which
      now had `family`. PR #50's migration `0002` ran
      `ALTER TABLE instrument ADD COLUMN IF NOT EXISTS family text` in
      production.
    - The target, `pr_49.instrument`, had been created days earlier without
      `family`, and every later deploy left its shape as it was. The structural
      step was:

      ```sql
      -- a no-op on a table that already exists, so pr_49 keeps its first shape for good
      CREATE TABLE IF NOT EXISTS pr_49.instrument (LIKE pragma.instrument INCLUDING ALL)
      ```

      - Commit `44dd7ae693` built the clone "Neon-branch-style" and runs it on
        every deploy, Create and Update alike. A Neon branch is a snapshot taken
        once. Here the snapshot step reruns against a target that already
        exists.
        - The same commit copies the source's `_migrations` rows on every
          deploy "so `applyMigrations` short-circuits every migration prod has
          already run". The target's ledger then claims every migration
          production ran, whether or not it ran on the target.

## Root cause of occurrence

*Thought `IF NOT EXISTS` and `ON CONFLICT DO NOTHING` made the clone safe to
rerun on every deploy, actually they make a step safe to repeat on an unchanged
target, and a preview target falls behind its source the moment production
migrates.* (Material)

The design's input was Neon's branch model, named in the commit: "same shape as
Neon's branch databases". That model creates a branch once and never reconciles
it. The construct's comment claimed idempotence, which was true of the
operation and false of the outcome.

## Detection failure causes

- **Unit tests:** the clone tests passed `columnsPerTable` for the source only,
  and the mock returned an empty list for any other table. The target always
  looked identical or absent, never behind.
- **Production:** the prod stack's source and target are the same schema, and
  the clone returns early on that, so only a preview can reach this path.
- **Order of events:** it needs a preview created, production gaining a column,
  then that preview deployed again. A branch opened and merged within one
  migration's lifetime never sees it.

## Countermeasure

After the `CREATE TABLE IF NOT EXISTS … LIKE`, the runner reads both column lists
and issues `ALTER TABLE … ADD COLUMN IF NOT EXISTS <name> <type>` for each column
the source has and the target lacks. Bare `ADD COLUMN` is the one alter Aurora
DSQL accepts, so a NOT NULL production column arrives nullable in the preview,
the same compromise every migration here makes.

## Eradication

Structural, level 1. The preview's structure comes only from the branch's
migrations, and its record lists only what it ran, so the record and the
structure cannot disagree.

- `migrateFromSource` in `infra/cdk/src/internal/migration-runner/index.ts`
  applies the branch migrations production has already applied
  (`selectAppliedMigrations` in `pending-migrations.utils.ts`), copies rows on
  the columns both schemas share (`selectCommonColumns`), and only then lets
  `applyMigrations` run the branch's own migrations on those rows.
- `_migrations` is never copied. `CREATE TABLE … LIKE`, `selectMissingColumns`,
  `buildAddColumnSql`, `formatColumnType`, the catalogue type pattern and
  `listColumnDefinitions` are deleted. The clone can no longer name a column
  the target lacks, because it copies only columns the target has.
- Running every migration before copying, the simpler order, was tried and
  refused. It runs a branch's backfill on empty tables, then copies production
  rows in with the new column empty. A real Postgres run left `family = NULL`
  on every copied instrument (measured).
- `infra/cdk/test/unit/migration-runner-clone.test.ts` asserts the order: the
  migration production applied runs before the first copied row, and the
  branch migration after the last one. It fails if `_migrations` is copied or
  if every migration runs before the copy.
