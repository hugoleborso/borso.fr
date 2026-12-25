---
date: 2026-12-25
introduced-at: conception
detected-at: ci
severity: low
related-pr: '#406'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/vitest-coverage-gate.ts]
time-to-detect: hours
tags: [vitest, pre-push, migrations, ci, dsql]
zone: scripts/vitest-coverage-gate.ts
recurs: none (the coverage entries are about the gate, here the test itself was never selected)
---

# The new table no local test saw

## User impact

| PR #579, 2026-12-24 | Seen | Expected |
| --- | --- | --- |
| The migration that adds `board` and `board_version` | Every local gate green, then CI red at 12:33, `app-tests (mois-des-darons)` | Red before the push |

The two tables would have been open to the read-only agent user on production. The test that refuses it did its work, but only in CI. The mutation shards failed in the same run, 51585938251.

## Causal chain

- CI was the first to run `opens to that user the tables that hold no secret and no sign-in, and none added since`.
  - Why? The pre-push selects tests with `vitest --changed`, and it left `stack.test.ts` out.
    - Why? That test lists the tables from the `.sql` files on disk, and Vitest follows imports only.
      - Each app's config named the files that rerun every test, and held one pattern.

        ```ts
        const CONFIG_FILES_THAT_RERUN_EVERY_TEST = ['**/{vitest,vite}.config.*']; // ❌ no migration
        ```

## Root cause of occurrence

*Thought a `.sql` file could not select a test, because it is not a module, actually Vitest reruns everything when a changed file matches `forceRerunTriggers`, whatever its type.* (Method)

`vitest-changed-skips-a-test-that-reads-files.md` wrote the limit down on PR #406: « A `.sql` file is not a module, so a glob does not help there ». The setting that lifts it was already in every config.

## Detection failure causes

- **Pre-push:** `--changed` with nothing to select prints `No test files found` and exits 0, which reads as a pass.
- **Knowledge:** the entry recorded the hole as the way things are, so no later reader looked for a way to close it.

## Countermeasure

PR #579 added the two tables to the blocklist, in 24f778d47.

## Eradication

**Type:** DevX check (level 2). `listFilesThatRerunEveryTest` names the config and the migrations of the folder it is called from. Every application and the root config call it, where nine copies of one list stood.

**Reference:** the commit adding this file.

```diff
+export function listFilesThatRerunEveryTest(configUrl: string): string[] {
+  return ['{vitest,vite}.config.*', 'api/src/database/migrations/*.sql'].map((pattern) =>
+    join(fileURLToPath(new URL('.', configUrl)), pattern),
+  );
+}
```

The path is absolute because `**` skips a folder that starts with a dot, so `**/migrations/*.sql` matched nothing in `.claude/worktrees/`, where the agents work. The review of this sweep found it in the first version. `scripts/vitest-coverage-gate.test.ts` holds it.

**Proof it works:** with one blank line added to `0006_boards.sql`, `vitest run --project core --changed HEAD` in Mois des Darons printed `No test files found, exiting with code 0` on `main`. With the change it runs 225 files and 1,796 tests (measured).

**Cost:** a push that changes a migration runs the whole core project of that app.

**Similar instances:** `git grep -ln "migrations'" -- '*.test.ts'` lists the tests that read migrations. The back-end ones run only in CI, as before.
