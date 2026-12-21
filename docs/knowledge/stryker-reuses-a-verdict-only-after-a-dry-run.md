---
summary: 'A Stryker incremental run whose every mutant result is reused still pays its whole dry run first, because the reuse rule compares the coverage that dry run measures; skipping a finished batch has to happen before Stryker starts.'
triggers:
  output:
    - 'mutant result\(s\) are reused'
  paths:
    - 'scripts/mutate-changed.sh'
---

# Stryker reuses a verdict only after a dry run

## Symptom

A second run over the same three Archipel files, with nothing changed and
the incremental file of the first run, took 8 s against 10 s for the first
one (measured, `@stryker-mutator/core` 9.6.1):

```text
INFO DryRunExecutor Initial test run succeeded. Ran 13 tests in 2 seconds
INFO IncrementalDiffer Incremental report:
	Mutants:	0 files changed (+0 -0)
	Result:		26 of 27 mutant result(s) are reused.
```

The dry run ran in full before the differ said nothing had moved. For a
batch of ten Archipel files the dry run alone measured 19 to 29 s.

## Causal chain

1. `IncrementalDiffer` (`dist/src/mutants/incremental-differ.js`) reuses a
   killed mutant when one of its killing tests is `same` in a diff of the old
   coverage against the new, and a survivor when no covering test was
   `added`.
2. The new coverage comes from the dry run of this run, under
   `coverageAnalysis: 'perTest'`. So the differ cannot decide before the dry
   run has finished.
3. Only when the test runner reports no coverage at all does the differ
   reuse every result without that comparison.

## What to do

A caller that can prove a batch already passed on the same inputs skips the
Stryker call itself. `scripts/mutate-changed.sh` writes a marker after a batch
passes, named after a hash of every input the run read that can differ
between two checkouts of one merge base, and skips the batch when the marker
matches.
