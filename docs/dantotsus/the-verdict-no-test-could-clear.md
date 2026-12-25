---
date: 2026-12-25
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#216'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/keep-only-kills.sh, scripts/mutate-changed.sh, .github/workflows/full-suite.yml, scripts/mutate-changed.test.ts]
time-to-detect: weeks
tags: [mutation, stryker, ci, gates, tooling]
zone: scripts/mutate-changed.sh
weak-point: gate-measures-nothing
recurs: [a-fixture-changed-and-stryker-kept-the-verdict]
---

# The verdict no test could clear

## User impact

Two agents of PR #582 wrote the missing test and the gate stayed red. One line says a mutant "stayed reported Survived over two runs while four tests failed on it by hand", until the incremental file was deleted.

| Run on a file with a module constant | Seen | Expected |
| --- | --- | --- |
| 1, no test | 0, with 4 mutants not covered | the same |
| 2, a test that covers the constant is added | 25, with 3 mutants not covered | 100 |

Reproduced in this session on a probe under `scripts/`.

## Causal chain

- Run 2 kept three verdicts of run 1.
  - Why? Stryker reuses a verdict that is not a kill unless a new test covers the mutant.
    - Why did it see no new test? The mutants sit in `const LABELS = ['a', 'b']`, which runs when the module loads and not inside a test, so no test is credited with them.
      - Why does a fresh run read 100? `ignoreStatic` leaves such a mutant out, and a reused verdict skips that rule.

## Root cause of occurrence

*Thought a verdict stays true while the source and the tests it depends on stay the same, actually Stryker cannot see which test reaches a module constant, so it keeps the old failure.*

`incremental-differ.js` of `@stryker-mutator/core` 9.6.1 ends its reuse rule with "A non-killed mutant did not get new tests, no need to rerun it".

## Detection failure causes

- **The earlier entry:** it named the file after what Stryker does not read, such as a fixture. It said an edit to a test is safe, which holds for code that runs inside a test.
- **Local runs:** a reused verdict prints the same table as a measured one.

## Countermeasure

Deleting the incremental file by hand, which both agents did.

## Eradication

**Type:** structural impossibility (level 1). `scripts/keep-only-kills.sh` runs before each incremental run and keeps only the kills of its file. A failing verdict is never there to reuse, so it is always measured again.

**Reference:** the commit adding this file.

```diff
+kills=$(jq -c '.files[].mutants |= map(select(.status == "Killed"))' "$1")
```

**Proof it works:** from the same first file, the old script read 25 and the new one 100, with the 2 kills of the other file reused. A test in `scripts/mutate-changed.test.ts` holds that only the kills are handed over.

**Limit:** a timed-out mutant runs again too.

**Similar instances:** `grep -rn "incrementalFile" .github scripts` lists the callers. The three jobs of `full-suite.yml`, which grade `main`, had the same defect and call the script too. Their next run is the first to use it.
