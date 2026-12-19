---
date: 2026-12-19
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#527'
fix-commits: [self]
eradication-level: 5
eradication-paths: []
time-to-detect: minutes
tags: [kaizen, stryker]
zone: apps/borso-fr/stryker.config.js
recurs: [a-config-change-no-mutation-run-read]
---

# The full suite that mutated hooks gated on change only

Status: the countermeasure ships in this pull request. The eradication is a
proposal waiting on the operator's answer.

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

The class is "a config change widens what the full suite scores, and no
pull request run scores it". Both options are the operator's call, because
they change how long a pull request's CI takes.

| Option | What he sees day to day | Cost |
| --- | --- | --- |
| A pull request that changes a workspace's Stryker or mutation Vitest config runs that workspace's full mutation instead of a dry run | Such pull requests (config edits, rare) wait for a full mutation; a config can no longer turn `main` red | borso-fr took 3 min 9 s and banana-rush 4 min 17 s in run 50483875764; a change to `stryker.shared.js` runs every workspace |
| Keep the dry run | No change | A widened config is first scored on `main`, and the next sweep finds it |

Recommended: the first. It is a one-flag change in `mutate-changed.sh` and
makes the defect impossible to merge (level 2, DevX check).
