# A pull request hears back in five minutes, and is checked as much

## Who it is for

The operator and each agent, who wait for CI at every push. The operator asked on 2026-12-26 for a CI that never runs longer than five minutes. A run that reaches every application took 423 s on 2026-12-27, before the last changes.

This spec was written after the code.

## Behaviours

1. Every test that ran before still runs, with the same assertions or stricter ones. A file that is split keeps each of its cases. No test is skipped, no coverage or mutation threshold is lower, no time limit is longer, and no file is newly excluded.
2. Each pure file of an application is still held to 100 % coverage, file by file. Pragma and Archipel split their pure suite in two projects, and collect coverage over the tests of the gated files alone. A gated file no test covers still fails, and each test file belongs to exactly one project.
3. The database suites of Pragma and Archipel run on several workers, one database per worker, so a test never sees the rows of a file that runs beside it.
4. The mutation of a pull request grades the statements it changed, and the whole of a file that is new, or whose test is new or lost a line. A part split from a test, such as `price.sales.core.test.ts`, counts as a test of `price.core.ts`. The whole tree is graded on `main`.
5. A change to a module of `packages/shared/` runs the tests of the applications that import it, directly or through another shared module. A file nothing traces runs those of every application.
6. A test file that takes more than 20 % of its suite and more than 30 s fails its job and is named, in the pure suites and in the browser suite of Archipel. Local runs carry no such check, because a file run alone is its whole suite.
7. `main` warns when the median time of a CI job passes 280 s, and fails past 336 s. A pull request is never refused for its time.
8. The decks Borsouvertures ships are the same as before, and are built by replaying each line once.
9. The bubble the board opens on a spot is measured at its final size, on every spot and for the move of the robber or the pirate on every tile. The tests used to measure it while it grew, up to 24 px short.
10. A person sees no change in any application.

## Success

| Figure | Before | Target |
| --- | --- | --- |
| Wall time of `ci.yml` on a pull request, over the green runs of a week | 32 of 53 replayed runs under 300 s, by simulation, 4 before the first change | 300 s at most, runs that waited for a runner apart |

Measured after the merge, 40 green runs of `ci.yml` from 2026-12-20 to the opening of #610 reached 11 test jobs or more. Their median wall time was 512 s, from 395 to 999 s, waits for a runner included. The 423 s above is the first run of #610 itself.

Read it with `gh api repos/hugoleborso/borso.fr/actions/workflows/ci.yml/runs`. The account runs 20 jobs at once, so a run that starts beside others waits, and no change to `ci.yml` removes that wait.

## Out of scope

- The number of jobs the account runs at once.
- The time of `full-suite.yml` on `main`.
