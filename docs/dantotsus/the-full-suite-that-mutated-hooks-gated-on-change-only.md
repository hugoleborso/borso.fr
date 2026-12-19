---
date: 2026-12-19
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#527'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/mutate-changed.sh]
time-to-detect: minutes
tags: [kaizen, stryker]
zone: apps/borso-fr/stryker.config.js
recurs: [a-config-change-no-mutation-run-read]
---

# The full suite that mutated hooks gated on change only

## User impact

Four minutes after PR #527 merged, `full-suite` on `main` failed for
borso-fr and banana-rush (ci: run 50483875764). Every pull request since
reads a red `main`.

| Expected | Seen |
| --- | --- |
| Hooks mutated when a pull request changes one, as the operator chose | Every hook mutated on every push to `main` |
| borso-fr scores 100 | 92.85, `use-reduced-motion.hook.ts` at 50.00, one survivor and two mutants no test covers |

## Causal chain

- `full-suite` failed on borso-fr and banana-rush.
  - Its Stryker run mutates whatever `stryker.config.js` lists, and every
    app's config listed `site/src/**/*.{core,utils,adapter,hook}.ts`.
    - PR #527 added `hook` to those globs in the same commit that added it
      to `scripts/mutate-changed.sh`.
      - 36 of the 47 hooks have no sibling test (`git ls-files` over
        `apps/*/site/src`, this session), and some tested ones keep survivors.
  - The pull request's CI was green.
    - `mutate-changed.sh` passes `--mutate` with the changed files, so CI
      never read the configs' globs.
    - A changed `stryker.config.js` only dry-runs its workspace, which builds
      the sandbox and scores no mutant.

## Root cause of occurrence

*Thought the configs' `mutate` glob and `mutate-changed.sh` select the same
files, actually the glob is read only by the full suite, which mutates every
file it matches, and `mutate-changed.sh` overrides it with `--mutate`.* The
script's own call says it: `--mutate "$(echo "$gated_files" | paste -sd, -)"`
(`scripts/mutate-changed.sh`, read this session). Had the author known it,
adding a class "on change only" would have touched the script alone.

## Detection failure causes

- **Pull request CI:** a changed config gets `stryker run --dryRunOnly`. The
  dry run proves the sandbox builds, which is what
  `a-config-change-no-mutation-run-read` needed, and nothing about scores.
- **Self-validation:** the eradication block of
  `the-hooks-the-mutation-gate-never-reads` says "Dry runs of borso-fr, talos
  and last-loop-lepin succeeded". No full run was made before the merge.
- **Standard:** `docs/standards/10-testing.md` already said "mutation on
  change only" for `.hook.ts`. Nothing reads the standard against the
  configs.

## Countermeasure

The seven `stryker.config.js` drop `hook` from `mutate`. The mutation Vitest
configs keep the hook tests, so `--mutate` on a changed hook still finds
them. Verified this session: borso-fr's full run scored 100.00 in 4 min 11 s
with no hook in it, and `stryker run --mutate site/src/lib/copy-text.hook.ts`
in pragma scored 100.00 (6 killed).

## Eradication

**Type:** DevX check (level 2). A pull request that changes a workspace's
Stryker or mutation Vitest config, or a shared Stryker file, now runs that
workspace's whole mutation suite instead of a dry run. A widened glob is
scored before the merge, so it can no longer turn `main` red. The operator
chose this over keeping the dry run on 2026-12-19, knowing such pull requests
wait for a full run (borso-fr 3 min 9 s and banana-rush 4 min 17 s in run
50483875764).

**Property kept:** the full run builds the same sandbox, so the sandbox
failure `a-config-change-no-mutation-run-read` caught still fails the gate.
The skip for a workspace whose changed files already ran is gone, because
that partial run scores only those files.

**Proof it can fail:** with the script before this change, 5 of the 8 cases
of `scripts/mutate-changed.test.ts` fail; with it, all 8 pass (this session).

**Library:** none. Stryker is already the role.
