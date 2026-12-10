---
date: 2026-12-10
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#487'
fix-commits: [self]
eradication-level: 1
eradication-paths: [package.json, .github/workflows/ci.yml]
time-to-detect: weeks
tags: [tooling, pnpm, gates, typescript]
zone: package.json
recurs: [the-tooling-that-gates-everything-was-checked-by-nothing]
---

# The root typecheck that checked no app

## User impact

A session carrying the i18next 27 bump ran `pnpm typecheck` at the root, read exit 0, and nearly pushed a change that fails the borso-fr typecheck.

| | Seen | Expected |
| --- | --- | --- |
| `pnpm typecheck` at the root, i18next 27 installed | `exit=0` (measured in the shipping session of PR #487) | the two `TS2345` errors `apps/borso-fr` reports in `art/mondrian/App.tsx` and `titles.utils.test.ts` |

No broken code reached `main`. CI runs `pnpm -r typecheck`, which would have failed.

## Causal chain

1. The session cherry-picked the i18next 27 bump and ran `pnpm typecheck` at the root to check it.
2. The root `typecheck` script was `tsc -p tsconfig.json --noEmit`. That `tsconfig.json` covers `scripts/`, `.claude/skills/` and `eslint-rules/`, and no workspace.
3. The command passed. The session cleared `node_modules/.cache/tsc` in borso-fr on a hunch and ran the app's own `typecheck`, which failed.
4. The session's summary then named "stale incremental tsc caches" as the cause. No run ever compared the app's typecheck with and without its cache. The root command had simply never reached the app.

## Root cause of occurrence

**Method.** PR #55's eradication (commit `24a70649df`, `the-tooling-that-gates-everything-was-checked-by-nothing`) gave the tooling typecheck the root script name `typecheck`. Every reader already took `pnpm typecheck` for the whole repository: `README.md` lists it as the common check, and plans such as `docs/features/meta/tech-lead-orchestrator/plan/plan.md` write "`pnpm typecheck` clean (`tsc --noEmit` dans chaque workspace)". The name said one thing and the script did another.

## Detection failure causes

- CI and the git hooks call `pnpm -r typecheck` and the tooling check as two steps, so no gate ever ran the bare root command and showed what it skipped.
- `tsc` prints nothing on success, so a check that reads no app file looks like a check that found no error.

## Countermeasure

The session typechecked every workspace with `pnpm -r --workspace-concurrency=2 run typecheck` before pushing #487, and closed the i18next 27 pull request.

## Eradication

**Type:** Structural impossibility (level 1). The root `typecheck` now runs `pnpm -r typecheck` and then `typecheck:tooling`, so the command every reader already types checks what they think it checks. CI runs that one command in place of its two steps, so CI and a session can no longer check different things under one name. The tooling half no longer runs when a workspace already failed.

**Proof it can fail:** with `export const planted: number = "x";` planted in `apps/skull-king/site/src/`, the old command (`pnpm run typecheck:tooling`) exited 0 and the new `pnpm typecheck` exited 1, naming `zz-planted.ts(1,14): error TS2322`.

**Rejected:** a knowledge entry saying "use `pnpm -r typecheck`". It leaves the misleading name in place for the next reader. Renaming the tooling script alone, with no root `typecheck`, would make `pnpm typecheck` fail with "missing script", which is safer but still wrong for every README and plan that names it.
