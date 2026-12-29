---
date: 2026-12-29
introduced-at: self-validation
detected-at: review
severity: high
related-pr: none (the mutation gate has graded pure files only since commit 14fc404a6 of 2026-08-08)
fix-commits: [self]
eradication-level: 4
eradication-paths: [scripts/wiring-survivors.sh, stryker.wiring.config.js, .claude/workflows/feature-pipeline.js]
time-to-detect: one review round
tags: [testing, mutation, review, process]
zone: scripts/mutate-changed.sh
weak-point: gate-measures-nothing
recurs: none (the earlier entries are gates that failed to run, this one is code no gate covered)
---

# Technical review: 128 blocking findings are a behaviour with no test, instead of 0

## User impact

The operator waits. A first review that fails sends the branch back for a fix
round and a second review.

| | Seen | Expected |
| --- | --- | --- |
| Blocking findings in the 81 failed technical reports read, December 2026 | 308 | 0 |
| Of them, a behaviour of the spec that no test holds | 128, the largest group | 0 |

Measured on 2026-12-29 by reading the blocking rows of each report.

## Causal chain

- The reviewer sends the branch back: « probed, suite green »
  - They removed a prop, a call or a component by hand, and every test still passed
    - The implementer had graded the branch, with 100 % of the mutants killed
      - `mutate-changed.sh` grades `.core`, `.utils`, `.adapter` and `.hook` files, and no page or component
        - Of the 128 rows, 1 names a graded file first, and 41 name a `.tsx` source or test first (measured). 44 name no file

The line of defect, in `scripts/mutate-changed.sh`:

```bash
mutate_changed_in "$app" "apps/$app" '\.(core|utils|adapter|hook)\.tsx?$' …
```

On PR #595, `headerFold.unfold()`, `isFolded`, `isHiddenOnPhone` and
`isBackBesideCover` could each be removed from its page with the suite green.
The reviewer found the four by hand.

## Root cause of occurrence

*Thought a component holds no decision once its logic sits in a pure file, so a
100 % mutation score covers the branch, actually the wire between the two is a
decision too, and it was the one no gate removed.*

`docs/standards/10-testing.md` says the gate runs « scoped […] to the statements
the branch changed in its pure files ». The score reads 100 % and says nothing
of the rest.

## Detection failure causes

- **Typing:** a dropped handler or an optional flag compiles.
- **Mutation:** the page is not in its file set.
- **Coverage:** its gate reads the same pure files.
- **Local validation:** the implementer reads the 100 % score as the verdict on the branch.
- **Review:** it caught them, one round late.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it to the reviewer | ours, today | 128 blocking rows in December |
| Ask the implementer in the brief for a test per behaviour | ours | already written in `/route` and in the brief of each slice, and the 128 rows came after it. Not run again |
| Full Stryker on the changed components | ours | PR #595, two files: 202 mutants, not finished in 9 min 50 s |
| Remove a call or a condition | [PIT's `VOID_METHOD_CALLS` and `REMOVE_CONDITIONALS`](https://pitest.org/quickstart/mutators/) | [Stryker lists no equivalent](https://stryker-mutator.io/docs/mutation-testing-elements/supported-mutators/) for a prop or a component, so we add one |
| Every prop, on whole statements | ours | `last-loop-lepin/screens-fit`, 89 files: 4,042 mutants made, stopped |
| Every prop, on changed lines | ours, on [Google's rule of grading changed lines only](https://arxiv.org/pdf/2102.11378v1) | same branch: 862 graded in 8 min, 598 lines to read, labels and ids most of them |
| Handlers, flags, conditions, calls and components, on changed lines | ours, on the same paper's rule of hiding what no test should catch | same branch: 538 graded in 5 min 19 s, 162 lines, one line each |

## Countermeasure

`scripts/wiring-survivors.sh <base> apps/<app>` removes each wire of the changed
lines in turn and prints the ones the suite does not miss. The implementer runs
it after the last slice, before any review.

Replayed on the commits two reviews had refused:

| Review | Untested behaviours it blocked on | Printed by the script |
| --- | --- | --- |
| PR #595 | 6 | REPLAY595 |
| `last-loop-lepin/screens-fit` | 4 | 2. The other two sit on lines the branch had not changed |

## Eradication

**Type:** detection (level 4). `/technical-validation` and the pipeline's brief
ask for the run. No hook refuses a branch that skipped it.

**Reference:** the commit adding this file.

```diff
+            `- run \`scripts/wiring-survivors.sh ${gradedFrom} apps/<app>\` the same way for each app whose components changed. […]`,
```

**Proof it can fail:** on the reviewed commit of `last-loop-lepin/screens-fit`
it exits 1 and prints `site/src/routes/TeamJoinPage.tsx:69  <Button`, the
sign-in button the reviewer had disabled by hand.

**What it lets through:** a behaviour on a line the branch did not change, a
wrong number or class, a wire in a `.ts` file, a sentence with the wrong words.

**Similar instances:** the API's services have the same hole. 11 of the 120
blocking correctness rows name a service first (measured). Their tests need a
database for each mutant, so this change leaves them out.
