---
date: 2026-12-01
introduced-at: implementation
detected-at: local
severity: high
related-pr: '#448'
fix-commits: [adf3ee59, self]
eradication-level: 2
eradication-paths: [scripts/hooks/hook.ts, scripts/hooks/hook.test.ts]
time-to-detect: days
tags: [hooks, harness, claude-code, session-start, meta]
zone: scripts/hooks/hook.ts
recurs: none (the-hooks-that-never-loaded had the same symptom from another cause, a session started outside the clone)
---

# The hook that needed the install it was meant to run

## User impact

In a hosted session whose environment has no setup script, no hook of the
repository ran. That covers the guards, the knowledge prints and the
SessionStart install. The session also started without `node_modules` or the
AWS CLI.

| | Seen | Expected |
| --- | --- | --- |
| SessionStart in a fresh "Borso Admin" session, 2026-12-01 | no `[install-repo-deps]` line, no `node_modules`, `aws: command not found` | the install lines, then a working `scripts/db-read.sh` |
| `scripts/db-read.sh` in that session | `node_modules/.bin/tsx: No such file or directory` | one row |
| Any PreToolUse guard (merge to prod, discarding reset, PR body) | did not run | refuses or warns |

The operator saw none of it. A hook that exits with an error other than 2
blocks nothing and tells the model nothing. The session found it only because
`db-read.sh` failed (measured, in the session of PR #448).

## Causal chain

- No hook ran and nothing was installed.
  - Every event runs one command, `node scripts/hooks/hook.ts`
    (`.claude/settings.json`). Run by hand on the fresh clone, it died with
    `ERR_MODULE_NOT_FOUND: Cannot find package 'oxc-parser'` (measured).
    - `hook.ts` imported `hook-events.ts` statically. That file imports every
      check. `comment-only-change.core.ts` imports `oxc-parser` (since #430,
      2026-11-29), and `shell-command.core.ts` imports `unbash` (since #411,
      2026-11-27).
      - Node resolves the whole static import graph before the first line
        runs. So the SessionStart check, which runs
        `scripts/install-repo-deps.sh`, could never run on a clone that
        needed it. **Method.**
        - The environment "Borso.fr" has a setup script and "Borso Admin" has
          none (`get_environment`, measured). Where a setup script installs
          the packages first, the hook loads. So every session the authors of
          #411 and #430 watched had its packages already (inferred).

## Root cause of occurrence

*Thought the hook entry point could import anything the repository installs,
actually it is the program that installs it, so it can only rely on Node
itself.* **Method.**

The dispatcher grew one check at a time, and each check was free to import a
package. No file said that the entry point runs before the install. The
SessionStart check sits in the same list as checks that need packages, so
the install step was loaded by the same import that failed for want of it.

## Detection failure causes

- **Tests:** every test runs after `pnpm install`, so no test ever ran the
  entry point without packages.
- **The hook contract:** Claude Code treats an exit status other than 2 as a
  non-blocking error. A crashing guard looks like a guard that passed.
- **The environments:** the environment the authors work in installs the
  packages in its setup script and hides the bootstrap order.
- **Prior entry:** `the-hooks-that-never-loaded.md` already recorded the same
  symptom. The backlog row it inspired (`cloud-environment-project-folder.md`)
  named the old cause, so the session that hit the new one first looked for
  the old one.

## Countermeasure

`hook.ts` now imports the checks dynamically. On `ERR_MODULE_NOT_FOUND` it
runs `scripts/install-repo-deps.sh` with its output on stderr, then imports
again (`adf3ee59`, PR #448). On the fresh clone of that session, the
SessionStart hook then printed the `[install-repo-deps]` lines and every later
hook ran (measured).

Two options were weighed. Running the install as a separate SessionStart
command in `.claude/settings.json` would also work, but it covers only
SessionStart. A session resumed on a reclaimed container, whose first event is
a PreToolUse, would still crash. The retry in `hook.ts` heals the first event
of any kind. Taken.

## Eradication

**Type:** test (level 2)

`scripts/hooks/hook.test.ts` walks the static imports of `hook.ts`, following
relative paths, and fails on any package other than `node:`. A check that
imports a package now has to be reached through the dynamic import, which
the retry covers. A second case proves the walk sees a package one level
down, so the guard cannot pass by reading nothing.

**Proof it can fail:** `hook.ts` from before PR #448 was put back in a scratch
copy, and the test refused it:

```
FAIL scripts/hooks/hook.test.ts > hook.ts > loads no package before it can install the dependencies of a fresh clone
+ Received
+ [
+   "oxc-parser",
+   "unbash",
+ ]
```

The current file was restored and both tests pass.

**Library considered:** none fits. The role is "load a plugin list after a
bootstrap step", and a dynamic import is the language's own answer.

**Similar instances:** `grep -n "command" .claude/settings.json` shows that
every hook event goes through `hook.ts`, so this guard covers all of them.
`scripts/install-repo-deps.sh` is bash and needs only the tools it installs.
