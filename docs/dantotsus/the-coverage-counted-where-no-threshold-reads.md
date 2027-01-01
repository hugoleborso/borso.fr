---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#610'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [scripts/app-core-tests.sh, .husky/pre-push, .github/workflows/ci.yml]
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

`test:core` of Pragma and Archipel calls `scripts/app-core-tests.sh`, which runs
the two projects one after the other and gives `--coverage` to `core` alone. The
second starts even when the first fails.

## Eradication

`test:core --coverage` was the line every author wrote, and it was wrong in two
applications. It is now right in all of them, wherever it is written, because the
application's own script makes the choice. The push, `ci.yml`,
`/route`, the technical validator and the feature pipeline call that line.
`ci.yml` keeps one exception, Pragma, whose second project runs on several
machines.

A test reads each application: one that declares `core-ungated` calls the
script, and no other does. An application that splits its tests without it fails
that test.

**Reference:** the commit that adds `scripts/app-core-tests.sh`.

```diff
- "test:core": "vitest run --project core --project core-ungated",
+ "test:core": "../../scripts/app-core-tests.sh",
```

**Success check.** On 2027-01-14, the log of the last push that changes Pragma
shows coverage on the run of `core` and none on the run of `core-ungated`.

| Way | Run | Result |
| --- | --- | --- |
| counts coverage on the gated project alone | `scripts/app-core-tests.test.ts` | refused |
| splits its tests, and only then | `scripts/app-core-tests.test.ts` | refused |
| `main` counts it on `core-ungated` after a merge | `.github/workflows/ci.yml` runs on `main` too, with `test:core --coverage`, and `--project core` for Pragma | refused |
