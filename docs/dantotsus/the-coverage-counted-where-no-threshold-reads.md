---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#610'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [.husky/pre-push]
time-to-detect: four days
tags: [coverage, vitest, pre-push, gates, ci]
zone: .husky/pre-push
recurs: [the-coverage-gap-its-own-entry-had-named]
---

# Pre-push: 519 s of computing for the tests of one Pragma change instead of 388 s

## User impact

| Push of `ec6bb55bd`, 93 test files, 1,309 tests | Seen | Expected |
| --- | --- | --- |
| Computing, first pair of runs | 519 s | 388 s |
| Computing, second pair | 410 s | 302 s |

On `c95dd9557`, 6 files, nothing is gained: 24 and 18 s before, 21 and 21 s
after. The second start of Vitest costs what the coverage did.

## Causal chain

- The push spends a quarter of its computing counting lines nobody reads.
  - because it runs both pure projects under one flag:

    ```sh
    pnpm --filter "@borso-app/$app" run test:core --changed "$push_base" --coverage
    ```

    - because #610 split off `core-ungated`, the tests no threshold needs, and
      took the flag off in `ci.yml` alone.
      - because the hook says « Every Vitest run of this hook carries the
        per-file coverage gate ».

**Trigger.** The line above, on `ec6bb55bd` with its parent as the base.

## Root cause of occurrence

*Thought coverage on a run only adds a check, actually V8 counts in every test of
the run, and only `core` holds the files a threshold reads.* (Method)

`ci.yml` says it for CI: « V8 counting blocks nearly doubled the time of
archipel's tests, and no threshold needs them ».

## Detection failure causes

- **CI:** it never runs the hook.
- **The hook:** it prints the seconds of a gate, never what they were spent on.
- **The entry that added the flag:** its search asked for runs without it, so a run with a useless one looked right.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | 519 and 410 s |
| Two runs, coverage on `core` alone | ours, `ci.yml` | 388 and 302 s, same 1,309 tests. **Shipped** |
| One run, coverage set on `core` in the config | [Vitest](https://vitest.dev/guide/projects) | Not possible: « coverage is done for the whole process » |
| Only delete: no coverage on the push | ours, calculated | A gap comes back from CI. Set aside |

## Countermeasure

`run_app_tests` in the hook runs the two projects one after the other. The
second starts even when the first fails.

## Eradication

The split happens only when `test:core` names these two projects exactly. A
third project added there runs whole under coverage, so none is left out in
silence. Planted in Pragma and Archipel: a failing test in each project, a gap in
a gated file with a test, and a gated file without one. The gate failed each time.

**Reference:** the commit adding this file.

| Way | Run | Result |
| --- | --- | --- |
| The push counts coverage on `core-ungated` | `.husky/pre-push`, on `ec6bb55bd` | refused |
| `main` counts it too, after a merge | `.github/workflows/full-suite.yml:79` | passes |
| Agents count it, because their instructions carry the old line | `git grep -n "test:core --changed" -- .claude`, in `/route`, the technical validator and the feature pipeline | passes |
