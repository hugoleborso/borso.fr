---
date: 2026-12-01
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#450'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/hook.ts, scripts/hooks/load-checks.core.ts, scripts/hooks/load-checks.core.test.ts]
time-to-detect: days
tags: [harness, hooks, tooling, pnpm]
zone: scripts/hooks/hook.ts
weak-point: gate-measures-nothing
recurs: [the-hook-that-installs-the-packages-needed-them-to-start]
---

# A retried import Node 22 had already cached

## User impact

Every fresh cloud session since PR #448 starts without the pinned Node, and no agent is told why.

| | Seen | Expected |
| --- | --- | --- |
| `pnpm` in any shell | `WARN Unsupported engine: wanted node >=24 (current v22.23.5)`, logged 9 times by agents of 7 branches between 2026-11-29 and 2026-12-01, PR #450's validator among them (`grep -rh "Unsupported engine\|node >=24" docs/kaizen`, measured) | Node 24.22.3, the version `.nvmrc` pins and CI runs |
| This sweep's own `SessionStart` | `Failed with non-blocking status code`, ending in `ERR_MODULE_NOT_FOUND ... 'oxc-parser'` under `Node.js v22.23.5`, and an empty `~/.claude/session-env/<session>/` (measured) | Three `export` lines in the environment file, `/opt/node24/bin` and `PLAYWRIGHT_BROWSERS_PATH` among them |

## Causal chain

- An agent's `pnpm` runs on Node 22 although `/opt/node24/bin/node` prints `v24.22.3` (measured).
  - Why? PATH lists `/opt/node22/bin` and not `/opt/node24/bin`. The `SessionStart` check writes the line that puts Node 24 first, but this session's environment file is empty.
    - Why? `hook.ts` exited 1 before any check ran. Its first `import('./hook-events.ts')` failed because a fresh clone has no `node_modules`. It then ran `install-repo-deps.sh`, which installed them, and imported again. The second import failed with the same error.
      - Why did the second import fail with the packages installed? Node 22 caches a failed module job and answers the same specifier with the same rejection. Node 24 resolves again. A probe imports a module whose package is missing, creates the package, then imports again (measured):

```
/opt/node22/bin/node main.mjs
first ERR_MODULE_NOT_FOUND
second ERR_MODULE_NOT_FOUND
third (new URL) ok
/opt/node24/bin/node main.mjs
first ERR_MODULE_NOT_FOUND
second ok
```

      - Why does the hook run on Node 22? `.claude/settings.json` calls `node`, and the line that puts Node 24 first is the one this hook writes. The hook that picks the Node version runs on the version it has not picked yet.

## Root cause of occurrence

*Thought a failed `import()` can be retried once its cause is gone. Actually Node 22 keeps the failure in its module map for the life of the process, so the retry must run in a new process.*

The previous sweep's own verification passed, because it measured a split of the `SessionStart` checks that it then dropped for #448's retry at the merge ([`the-hook-that-installs-the-packages-needed-them-to-start`](./the-hook-that-installs-the-packages-needed-them-to-start.md), *Countermeasure*). Nobody ran the retry that shipped in a fresh clone on the Node the hook runs on.

## Detection failure causes

- **Verification:** the measured artifact was not the merged one. The fresh-worktree run happened before the merge with #448.
- **Unit tests:** vitest runs on whatever Node is on PATH with `node_modules` present, so no test reaches the retry.
- **Monitoring:** Claude Code reports the hook's exit 1 as non-blocking. The agents logged the symptom they saw, the engine warning, nine times. The working-conditions wall `session-start-never-installed` matched every line, and each sweep filed it there without opening the hook's own output.

## Countermeasure

None needed beyond the eradication. The next fresh session writes its environment file.

## Eradication

**Type:** structural impossibility (level 1). After the install, `hook.ts` runs itself again in a new process with the same Node flags, arguments and stdin, and exits with that process's status. A new process has an empty module map, so no cached failure can reach the second load, whatever Node runs the hook. The rerun carries `BORSO_HOOK_RERUN_AFTER_INSTALL=1`, and a rerun that still misses a package throws instead of installing again, so an install that fails ends the hook.

```diff
-    spawnSync('bash', [INSTALL_SCRIPT], { stdio: ['ignore', process.stderr, process.stderr] });
-    return importChecks();
+    if (loading.isRerun || !isMissingPackage(error)) throw error;
+    loading.install();
+    return loading.exit(loading.rerun());
```

`scripts/hooks/load-checks.core.test.ts` holds the four outcomes: loaded, rerun after an install, a failed rerun that throws without installing again, and any other failure.

**Proof:** fresh worktrees with no `node_modules`, the `SessionStart` input on stdin, `CLAUDE_ENV_FILE` set, run by `/opt/node22/bin/node` (measured):

- `main`'s `hook.ts` exited 1 with `ERR_MODULE_NOT_FOUND` and wrote nothing.
- The new `hook.ts` exited 0 and wrote `export PATH=/opt/node24/bin:"$PATH"`, the `~/.local/bin` line and `PLAYWRIGHT_BROWSERS_PATH`.
- With `install-repo-deps.sh` replaced by `exit 1`, the new `hook.ts` exited 1 after one rerun. A first version without the marker respawned itself 107 times in 15 seconds (the technical validation, row A03).

**Subtracted:** `scripts/hooks/hook.test.ts` asserted that `hook.ts` loads no package before the install. `scripts/hooks/session-start-loads-no-package.test.ts` asserts the same property with multi-line and re-export imports covered, and now carries the deleted file's positive control, so the first test went.

**Library considered:** none fits. The need is a clean module map after an install, which only a new process gives.

**Similar instances:** `grep -rn "await import(" scripts --include=*.ts | grep -v test` lists one other dynamic import, in `scripts/standards/run-node-checks.ts`, and nothing retries it after a failure.
