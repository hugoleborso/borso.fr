---
date: 2026-12-24
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#294'
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/persistence/database/local-schema.setup.ts, apps/archipel/test/dev-database.setup.ts, apps/banana-rush/test/dev-database.setup.ts, apps/last-loop-lepin/test/dev-database.setup.ts]
time-to-detect: weeks
tags: [meta, agents, dev-server, database]
zone: apps/archipel/test/dev-database.setup.ts
recurs: none (the first entry on rows a restart dropped)
---

# The restart that emptied the local games

## User impact

The operator saw nothing. Agents lost the games they had prepared.

| | Seen | Expected |
| --- | --- | --- |
| `scripts/dev-server.sh start archipel` after a stop, on PR #558 | 0 games, 0 users and 0 groups, in five friction lines from five agents | the games of the last run |

Each agent then rebuilt the games or loaded a dump kept in another agent's folder (their lines of 01:58, 09:10, 18:28, 18:58 and 19:36).

## Causal chain

- The restarted server showed an empty database.
  - Why? `pnpm dev` runs `dev:db` first, and `dev:db` called `setup` from `test/setup-postgres.ts`.
    - Why does that empty it? `setup` is the back-e2e global setup, and its first statement is the faulty line:

```ts
await sql.unsafe('DROP SCHEMA IF EXISTS public CASCADE');
```

  - Why did the other applications not complain as much? Five of them seed after the drop, so only rows added by hand are lost. Archipel, Banana Rush and Last Loop Lépin seed nothing.

## Root cause of occurrence

*Thought applying the migrations to a test database and to a development one is the same job, actually a test wants an empty database each time and a developer wants the rows of yesterday.*

`scripts/local-postgres.sh` already says so in its usage: "`test` (the default) is the harness's to drop, `dev` is a dev server's to keep."

## Detection failure causes

- **Local:** the line `[dev:db] migrations applied` reads as an addition. Nothing printed that rows were dropped.
- **Review:** eight applications held their own copy of `setup-postgres.ts`, so each new one copied the call with the file.

## Countermeasure

The three applications that seed nothing call `keepOrRecreateLocalSchema`. It hashes the migration files, keeps the schema when the hash is the one stored on it, and rebuilds it otherwise. Verified on Archipel: a row written before `stop` was there after `start`, and the server printed that the data was kept.

## Eradication

**Type:** structural impossibility (level 1). The drop has one home, and the start of an application without a seed no longer reaches it while the migrations stand still.

**Reference:** the commit adding this file. The eight copies of the migration runner are one module.

```diff
-import { setup as applyMigrations } from './setup-postgres';
-await applyMigrations();
+const outcome = await keepOrRecreateLocalSchema(requireDatabaseUrl('archipel'), MIGRATIONS_DIRECTORY);
```

**Proof it can fail:** not a check. With no stored hash, the first start printed `migrations applied to an empty database`.

**Similar instances:** `grep -ln "applyMigrations" apps/*/test/dev-database.setup.ts` lists the five applications that still rebuild. They seed right after, and `scripts/dev-server.sh` tells its caller to restart to load a changed seed, so a rebuild is what they promise.
