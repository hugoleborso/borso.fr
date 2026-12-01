---
date: 2026-11-30
introduced-at: implementation
detected-at: local
severity: high
related-pr: '#411'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/hook.ts, scripts/hooks/session-start-loads-no-package.test.ts, scripts/hooks/checks/session-start.core.ts]
time-to-detect: days
tags: [harness, tooling, agent-browser, pnpm]
zone: scripts/hooks/hook.ts
weak-point: gate-measures-nothing
recurs: none (one-failed-optional-install-silently-dropped-four-tools is one tool failing inside a running install; here the install never started)
---

# The hook that installs the packages needed them to start

## User impact

Every agent of the session that shipped PRs #435, #436, #439, #440 and #443 worked without the tools the session start installs, and none was told why.

| | Seen | Expected |
| --- | --- | --- |
| `agent-browser` in a validator's shell | `command not found`, logged 10 times by 8 agents between 2026-11-29 13:32 and 15:31 (the branches' friction logs, measured) | The pinned 0.41.2 on PATH, as `install-repo-deps.sh` step 6 puts it |
| `pnpm` in any shell | `WARN Unsupported engine: wanted node >=24 (current v22.23.5)`, logged 7 times by 6 agents (measured) | Node 24.22.3, the version `.nvmrc` pins and CI runs |
| `aws lambda invoke` in `scripts/database/db-read.ts` | `Unknown options: --cli-binary-format` on aws-cli 1.46.3 (logged by the orphan-schema agent, measured) | AWS CLI v2, which step 4 installs |
| Every guard hook of this sweep's own session | `SessionStart`, 23 `PreToolUse` and 22 `PostToolUse` calls failed with `ERR_MODULE_NOT_FOUND`, non-blocking, so each guard let its call through (this session's transcript, measured) | The guards refuse what they refuse |

## Causal chain

- In a fresh container, agents lacked agent-browser, the pinned Node and AWS CLI v2, and the guard hooks allowed everything.
  - Why? The `SessionStart` hook exited 1 before running `install-repo-deps.sh` (measured in this session, inferred for the shipping session from the three missing tools).
    - Why? Node could not load `scripts/hooks/hook.ts`: `Cannot find package 'oxc-parser' imported from scripts/hooks/checks/comment-only-change.core.ts`.
      - Why? `hook.ts` imported `hook-events.ts`, which imports every check of every event. Two checks import a package: `shell-command.core.ts` imports `unbash` (since #411) and `comment-only-change.core.ts` imports `oxc-parser` (since #423).
      - Why was the package absent? `node_modules` does not exist until `pnpm install` runs, and the only automatic `pnpm install` is step 3 of the script this hook runs.

```ts
import { CHECKS_BY_EVENT } from './hook-events.ts';
import { runHook } from './hook-runner.adapter.ts';

runHook(CHECKS_BY_EVENT);
```

  - Why did Node 22 run even where the install did run? The image puts `/opt/node22/bin` on PATH and ships Node 24 at `/opt/node24/bin` (measured, `v24.22.3`). Nothing put the pinned one first.
  - Why did the shipping session's hooks refuse commands later on? An agent ran `pnpm install` by hand (inferred from the `hook:no-prettier` refusals from 13:56). That fixed the imports, but `SessionStart` does not run again, so the tools and the PATH line stayed missing.

## Root cause of occurrence

*Thought the hook runner is one entry whose imports are free to grow, like any script. Actually `SessionStart` runs the hook in a container where nothing is installed yet, so a module it loads can use only what Node ships.*

Node's own message, read this session:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'oxc-parser' imported from
.../scripts/hooks/checks/comment-only-change.core.ts
```

Had the author of #411 known it, `unbash` would have been loaded only by the events that run after the install.

## Detection failure causes

- **Typing and lint:** a bare import is valid in every checkout that has `node_modules`, which is every checkout `tsc` and oxlint run in.
- **Unit tests:** each check is tested through a fake `HookWorld`, inside a vitest process that already loaded `node_modules`. No test loads `hook.ts` without packages.
- **CI:** CI runs `pnpm install` before any job, so it never starts without `node_modules`.
- **Monitoring:** Claude Code reports a failed hook as non-blocking and goes on. The agent sees no banner, not an error. Eight agents met the missing browser, and each logged the symptom it saw (`not on PATH`, `command not found`). None of the ten lines names the hook.

## Countermeasure

PR #448, merged while this sweep was open, made `hook.ts` import `hook-events.ts` dynamically. When that import fails with `ERR_MODULE_NOT_FOUND`, the hook runs `install-repo-deps.sh` and imports again. This sweep had shipped the same idea as a split of the `SessionStart` checks, and dropped it for #448's version at the merge. It adds what #448 did not: `SessionStart` writes `export PATH=/opt/node<major>/bin:"$PATH"` into the session's environment file when the image ships the major `.nvmrc` pins.

Verified in two fresh worktrees with no `node_modules`, before the merge with #448. `main`'s hook then exited 1 with `ERR_MODULE_NOT_FOUND` and wrote nothing. A hook that loads its checks after the install ran `pnpm install`, installed AWS CLI v2 and actionlint, reported `agent-browser 0.41.2`, and wrote three lines into the environment file, `/opt/node24/bin` among them (measured).

## Eradication

**Type:** DevX check (level 2). `scripts/hooks/session-start-loads-no-package.test.ts` walks the static imports of `hook.ts` and fails on any that is not relative or `node:`. #448 shipped no test, so a later static import of `hook-events.ts` would bring the crash back unseen. With the test, a check that needs a package can still join `hook-events.ts`, and cannot join the graph `hook.ts` loads before the install.

```diff
-import { CHECKS_BY_EVENT } from './hook-events.ts';
 import { runHook } from './hook-runner.adapter.ts';
+async function importChecks(): Promise<ChecksByEvent> {
+  const { CHECKS_BY_EVENT } = await import('./hook-events.ts');
+  return CHECKS_BY_EVENT;
+}
```

**Proof it can fail:** with `main`'s `hook.ts` restored, the test failed:

```
+   "/home/user/borso.fr/scripts/hooks/shell-command.core.ts: unbash",
+   "/home/user/borso.fr/scripts/hooks/checks/comment-only-change.core.ts: oxc-parser",
      Tests  1 failed | 3 passed (4)
```

**Library considered:** none fits. The need is the order in which one entry loads its modules, not a tool.

**Similar instances:** `grep -rln "from '[^.n]" scripts/hooks --include=*.ts | grep -v test` lists only the two modules above. `.husky/` hooks run after `pnpm install`'s `prepare` step, so they cannot meet this order.
