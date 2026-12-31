---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#610'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [scripts/app-core-tests.sh, .husky/pre-push, .github/workflows/full-suite.yml]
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

`scripts/app-core-tests.sh` runs the two projects one after the other, with
coverage on `core` alone. The second starts even when the first fails.

## Eradication

One script makes the choice. The push, the suite of `main`, `/route`, the
technical validator and the feature pipeline call it, so no author writes the
flag for an application. `ci.yml` keeps its own lines, because it splits the
tests over several machines, and it already counted right.

The split happens only when `test:core` names these two projects exactly. A
third project added there runs whole under coverage, so none is left out in
silence. Planted: a failing test in `core-ungated` of Pragma, and a gated file
without a test in Talos. The script failed each time.

**Reference:** the commit that adds `scripts/app-core-tests.sh`.

```diff
- pnpm --filter "@borso-app/$app" run test:core --changed "$push_base" --coverage
+ scripts/app-core-tests.sh "$app" --changed "$push_base"
```

**Success check.** On 2027-01-14,
`git grep -nE "test:core.*--coverage" -- .claude .husky .github` prints nothing.
It prints nothing today, and found the push, `full-suite.yml` and three
instructions before.

| Way | Run | Result |
| --- | --- | --- |
| counts coverage on the gated project alone, where an application splits the others off | `scripts/app-core-tests.test.ts` | refused |
| counts coverage on the whole suite of any other application | `scripts/app-core-tests.test.ts` | refused |
| `main` counts it on `core-ungated` after a merge | `scripts/app-core-tests.sh`, called by `full-suite.yml` | refused |
| An agent copies the old line from its instructions | `git grep -nE "test:core.*--coverage" -- .claude` finds none | refused |
| An author writes the old line again in a workflow | nothing refuses it, `git grep -nE "test:core.*--coverage"` finds it | passes |
