---
date: 2026-12-29
introduced-at: conception
detected-at: ci
severity: medium
related-pr: '#321'
fix-commits: [self]
eradication-kind: check
eradication-paths: [stryker-zero-test-guard.js, scripts/mutate-changed.sh, scripts/tests-of-files.ts, scripts/gates/checks-run-before-the-merge.gate.ts, .github/workflows/full-suite.yml]
time-to-detect: 38 days
tags: [ci, gates, github-actions, testing, mutation, stryker, vitest]
zone: apps/borsouvertures/vitest.mutation.config.ts
recurs: [the-backstop-nobody-was-standing-behind]
---

# CI: 9 merges landed on a red `main` in December instead of 0

## User impact

Every session starts from `main`. When it is red, nobody knows whether their own
change is good.

| December | Seen | Expected |
| --- | --- | --- |
| Merges made while the last verdict of `full-suite` was red (`gh run list`, measured) | 9 | 0 |
| From the merge to the verdict (106 runs, measured) | median 67 min, 1 in 10 past 136 | before the merge |
| Machine time of one green run (115 runs, measured) | median 93 min, 69 % of it mutation | none after the merge |

This chain explains the red of #552, which #517, #556, #557 and #559 landed on.
The five others landed on two other reds. #495, #528 and #530 followed #527,
which widened the `mutate` glob of Borso.fr. #573 and #575 followed #572, whose
misplaced configuration file kept Talos from loading 150 suites.

## Causal chain

- On `main`, after #552, four mutants survive: `explorer.core.ts` 65:5, 127:46
  and 204:38, and `card.core.ts` 105:10. The score is 99.96 instead of 100.
  - because `OpeningTrainerPage.test.tsx`, the one file counted as their killer,
    passes with each of them on, since its test picks its own 3 cards:

    ```tsx
    it('leaves the due and new counts unchanged after time spent in Explore', async () => {
      pickThreeNewCardsPerDay();
    ```

    - because its failures never spoke of the mutant. On `0dd49757d` it fails
      with « expected '6' to be '3' », with the mutant and without it. Three
      states stand side by side to make it a judge that always fails:
      - the 3 it reads is picked by the test before it
      - Stryker plays only the tests that run the mutant, by name, and the test
        that picks the 3 never opens the explorer
      - the jury of Borsouvertures holds the page tests. This is the line of
        defect, in `vitest.mutation.config.ts`:

        ```ts
        'site/src/**/*.test.ts',
        'site/src/**/*.test.tsx',
        ```

        - because these are the two lines `vitest.config.ts` runs the ordinary
          suite with. Stryker has read them as its jury since `a9c72cedd`, on 15
          August. #321 kept them when it gave Stryker a file of its own.
          - because a test that fails while a mutant is on was believed to have
            seen it, so any test could judge any file.

**Trigger.** #552 gives `OpeningTrainerPage.test.tsx` its own setup and leaves
`explorer.core.ts` alone. On `0dd49757d`, in `apps/borsouvertures`, run `pnpm exec
vitest run --config vitest.mutation.config.ts
site/src/routes/OpeningTrainerPage.test.tsx -t 'leaves the due'`. It fails with no
mutant.

## Root cause of occurrence

*Thought a test that fails while a mutant is on has seen it, actually it has seen
it only if it passes without it.* (Method)

The standard its author followed said « A mutant that survives is a change to your
code that no test noticed », and never when a failure counts. The documentation of
[Stryker](https://stryker-mutator.io/docs/stryker-js/configuration/#coverageanalysis-string)
gives the condition for this mode: « Your tests should be able to run independently
of each other and in random order ». Stryker checks that the tests pass on whole
files, then grades each mutant on a selection it never played without the mutant.
With the jury of pure tests alone, #321 scores 98.59 on 14 November with five
survivors, three of them those of `main`.

## Detection failure causes

- **`mutation` on #321:** same jury, so the same false kills from the first day.
- **`mutation` on #552:** it grades the files #552 changes. `explorer.core.ts` was
  not one, though one of its judges had just changed.
- **`full-suite` on `main`:** it grades everything, 86 minutes after the merge,
  when nothing can be stopped.
- **Comment of `full-suite`:** it lands on the commit of #552. Dependabot wrote #517.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| After a kill, play the same tests once with no mutant on, once for each set of tests | the control of an experiment. Stryker does it once, on whole files | 308 sets for 1,973 kills in 18 reports (measured). **Kept** |
| Play them again after every kill, and the kill again when it waited | our third version | 449 s instead of 136 s on `registration-settings-form.hook.ts`, and 2 sound mutants refused on a busy machine (measured) |
| Play the whole test file for each mutant | the runner's own `testFiles` | Stryker's limit counts the covering tests alone. A function no test asserts on scored 100 (measured) |
| Grade the diff of the pull request, each file by its own tests, and nothing on `main` | the operator, and [Google](https://arxiv.org/abs/2102.11378) for the diff | a change to another test no longer moves a file's score. **Kept** |
| The same with the jury as it was | the operator | `progress-reach.core.ts` scores 100 while its own test kills none of its 18 mutants (measured) |
| No merge while `main` is red | GitHub rulesets | refuses the 9 merges, three of which repaired `main`. The survivors still land |
| Leave it | ours | 93 machine minutes per merge, and the same alarm |

## Countermeasure

`5d41383c7` takes the page tests out of the jury of Borsouvertures and completes
the assertion of `takeBackMove`. `explorer.core.ts` and `card.core.ts` score 100
on 388 mutants with their own tests (measured).

## Eradication

A failure that also happens with no mutant on counts nowhere. Every workspace
grades through `stryker-zero-test-guard.js`. The first time a set of tests kills a
mutant, it plays the same set with no mutant on. When the set fails there, its
mutants have no verdict and the run exits 1, with the message of the test. No
author has a rule to know.

Each file is then graded by its own tests, so nothing outside the pull request
moves its score, and `full-suite.yml` is deleted. `ci.yml` still tests the changed
applications on `main`, median 5.7 min over 124 runs of December (measured).

The workflow cannot come back under another name. `checks-run-before-the-merge`
reads each workflow as YAML, and refuses a job that judges the code unless each
push of a pull request runs it. It no longer looks for the triggers that come after
a merge, since GitHub adds and spells them in many ways. Its first version did, and
accepted thirteen of fifteen forms of `on:` put on the deleted file, `on: push`
first (measured). All fifteen are refused now, and `on: [pull_request, push]` passes.

**Cost.** One more play for each set of tests, and at most one in each of the four
workers. That is 16 % to 44 % more plays on the 18 reports (measured). A kill takes
0.9 s of a worker on a GitHub runner (2,101 kills of two pull requests, measured),
so 100 kills cost 4 to 10 s more on four workers (inferred).

**Limits.**

- A test that fails at random can pass its one play without the mutant, then kill
  one. The waits of Testing Library and `vi.waitFor` no longer depend on the
  machine, because `waits-counted-in-turns.setup.ts` counts them in turns of the
  event loop.
- Stryker counts a mutant that runs out of time as detected. That needs a set of
  tests more than 8 s slower than on its first pass.
- A mutant that crashes outside a test stays out of the score, as before.
- A constant, an imported module or a fixture can bring a mutant back in a
  statement the pull request leaves alone. Nobody sees it before that statement
  changes.
- Two pull requests green apart can break `main` together. `ci.yml` shows it after
  the merge.
- A command that judges the code from a TypeScript file, or from an action of
  another repository, is not recognised. The gate follows the shell scripts and the
  actions of this one.

**Reference:** the commit rewriting this file.

```diff
+  return async (options) => {
+    const result = await play(options);
+    if (result.status !== 'killed') return result;
+    const control = await playWithoutMutant(options);
+    if (control.status === 'survived') return result;
```

| Way | Run | Result |
| --- | --- | --- |
| is a kill only when the same tests pass without the mutant | `scripts/stryker-zero-test-guard.test.ts` | refused |
| The same test in Talos and in Archipel, and one that reads a file the run before left | `mutantRun` of `stryker-zero-test-guard.js`, called in each application with a mutant written by hand | refused |
| fails the run on a mutant whose tests fail without it | `scripts/stryker-zero-test-guard.test.ts` | refused |
| hands Stryker the tests of the changed file, the parts split from them, and no other | `scripts/mutate-changed.test.ts` | refused |
| grades one file for real when %s moves | `scripts/mutate-changed.test.ts` | refused |
| a suite that starts at the merge | `scripts/gates/planted-defects.test.ts` | refused |
| a suite whose trigger is one word | `scripts/gates/planted-defects.test.ts` | refused |
| a suite whose triggers are a list on one line | `scripts/gates/planted-defects.test.ts` | refused |
| a suite that starts after another workflow | `scripts/gates/planted-defects.test.ts` | refused |
| a suite that starts when the pull request closes | `scripts/gates/planted-defects.test.ts` | refused |
| a suite started through a script | `scripts/gates/planted-defects.test.ts` | refused |
| a job of ci that needs one the pull request skips | `scripts/gates/planted-defects.test.ts` | refused |
| A weaker constant or fixture that an unchanged file imports | `scripts/mutate-changed.sh origin/main`, read. It grades changed sources | passes |
