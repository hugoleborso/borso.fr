---
date: 2026-12-29
introduced-at: self-validation
detected-at: review
severity: high
related-pr: none (the implementation brief never asked for the walk)
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/pr/covering-tests.core.ts, scripts/wiring-survivors.sh, stryker.wiring.config.js, .claude/workflows/feature-pipeline.js]
time-to-detect: one review round
tags: [testing, mutation, review, process]
zone: scripts/pr
weak-point: gate-measures-nothing
recurs: none (the earlier entries are gates that failed to run, this one is a walk no station made)
---

# Technical review: 128 blocking findings are a behaviour with no test, instead of 0

## User impact

The operator waits. A first review that fails sends the branch back for a fix
round and a second review.

| | Seen | Expected |
| --- | --- | --- |
| Blocking findings in the first technical review of December 2026 of 81 features, the ones that failed out of 104 | 308 | 0 |
| Of them, a behaviour of the spec that no test holds | 128, the largest group | 0 |

Measured on 2026-12-29 by reading the blocking rows of the oldest December
report of each feature. Later rounds and re-reviews are left out.

## Causal chain

- The reviewer sends the branch back: « (none found) »
  - 102 of the 128 rows say no test at all, the 26 others a test that does not hold the behaviour (measured by text match)
    - The implementer had a green suite and a 100 % mutation score on the branch's pure files
      - Both start from the code. `mutate-changed.sh` grades the files it finds, so a behaviour with no test, or with no code, is not in its list
        - The reviewer is the first to start from the spec: `.claude/agents/technical-validator.md`, category D, « Walk that section bullet by bullet »
          - The brief of the implementer asks to kill mutants. Only `/route` asks for a test per behaviour, and only at Tier 1

The line of defect, in `.claude/workflows/feature-pipeline.js`, was the last
proof the implementer had to give:

```js
`- kill each survivor of \`scripts/mutate-changed.sh ${gradedFrom}\`, run with run_in_background;`,
```

A second hole sits beside it. The mutation gate reads `.core`, `.utils`,
`.adapter` and `.hook` files, and no component. On PR #595,
`headerFold.unfold()`, `isFolded`, `isHiddenOnPhone` and `isBackBesideCover`
could each be removed from its page with the suite green.

## Root cause of occurrence

*Thought a 100 % mutation score and a green suite say the spec is tested,
actually both start from the code, and nobody before the reviewer started from
the behaviours of the spec.* (Method)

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
| Ask for a test per behaviour in words | ours, `/route` step 3 | asked at Tier 1 only, and nothing reads the answer |
| A table from behaviour to test, read by the gate that already guards the pull request | ours, on the reviewer's own category D | chosen. Asked on the commit `8311f3d81`, it names the specs with no table |
| Full Stryker on the changed components | ours | PR #595, two files: 202 mutants, not finished in 9 min 50 s |
| Remove a call or a condition | [PIT's `VOID_METHOD_CALLS` and `REMOVE_CONDITIONALS`](https://pitest.org/quickstart/mutators/) | [Stryker lists no equivalent](https://stryker-mutator.io/docs/mutation-testing-elements/supported-mutators/) for a prop or a component, so we add one |
| Every prop, on whole statements | ours | `last-loop-lepin/screens-fit`, 89 files: 4,042 mutants made, stopped |
| Every prop, on changed lines | ours, on [Google's rule of grading changed lines only](https://arxiv.org/pdf/2102.11378v1) | same branch: 862 graded in 8 min, 598 lines to read, labels and ids most of them |
| Handlers, flags, conditions, calls and components, on changed lines | ours, on the same paper's rule of hiding what no test should catch | same branch: 579 graded in 5 min 55 s, 173 lines, one line each |

## Countermeasure

The implementer walks the spec before the reviewer does.
`scripts/pr/check-feature-records.ts --opening` counts the behaviours of each
spec the branch carries, and asks for `validation/covering-tests.md`, one row
per behaviour, by its rank, with the file and the title of its test. It reads
each file and refuses a title it does not hold.

A title proves a test exists, not that it bites. So the second half cuts wires.
`scripts/wiring-survivors.sh <base> apps/<app>` removes each wire of the changed
lines in turn and prints the ones the suite does not miss. The implementer runs
it after the last slice, before any review.

Replayed on the commits two reviews had refused:

| Review | Untested behaviours it blocked on | Printed by the script |
| --- | --- | --- |
| PR #595 | 6 | 4, with 13 lines to read in 2 min 31 s on the two files concerned. A duration and a class name escape it |
| `last-loop-lepin/screens-fit` | 4 | 2. The other two sit on lines the branch had not changed |

## Eradication

**Type:** DevX check (level 2) for the table: the hook on the opening of a pull
request refuses a branch without it. Detection (level 4) for the wires:
`/technical-validation` and the pipeline's brief ask for the run, and no hook
refuses a branch that skipped it, because its list has to be judged.

**Reference:** the commit adding this file.

```diff
+            '- commit, run `pnpm exec tsx scripts/pr/check-feature-records.ts --opening`, and write the table of covering tests it asks for. […]',
+            `- run \`scripts/wiring-survivors.sh ${gradedFrom} apps/<app>\` the same way for each app whose components changed. […]`,
```

**Proof it can fail:** on the reviewed commit of `last-loop-lepin/screens-fit`
it exits 1 and prints `site/src/routes/TeamJoinPage.tsx:69  <Button`, the
sign-in button the reviewer had disabled by hand.

**What it lets through:** a row whose test does not hold its behaviour, which
stays the reviewer's. A tooling branch, because the gate reads the branches that
change an app and 51 of the 128 rows are under `docs/features/meta/`. A spec
with no *Behaviour* or *Use cases* heading. For the wires, a behaviour on a line the branch did not change, a
wrong number or class, a wire in a `.ts` file, a sentence with the wrong words.

**Similar instances:** the API's services have the same hole. 11 of the 120
blocking correctness rows name a service first (measured). Their tests need a
database for each mutant, so this change leaves them out.
