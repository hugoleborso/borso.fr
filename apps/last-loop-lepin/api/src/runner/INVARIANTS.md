# Invariants of last-loop-lepin, in `api/src/runner`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Runner

- A runner's slug is unique inside one edition, even when two creations arrive
  at once.
Held by: `runner.service.test.ts` › createRunner answers RunnerAlreadyExistsError to the second of two simultaneous creates
