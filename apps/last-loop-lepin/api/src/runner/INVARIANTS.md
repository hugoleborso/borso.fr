# Invariants of last-loop-lepin, in `api/src/runner`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Runner

- Two runners of one edition never share a bib, even when they are created at
  once.
Held by: `runner.service.test.ts` › createRunner answers RunnerBibTakenError to the second of two simultaneous creates of one bib

- A confirmed runner takes the lowest free bib of its kind, solo from 1 and relay after the relay offset, and two confirmations at once never share one.
Held by: `runner.service.test.ts` › createConfirmedRunner gives two simultaneous confirmations two different bibs

- Every name the runner form accepts gives a runner with a valid slug of its own.
Held by: `runner.controller.test.ts` › accepts every name the form accepts, each under a valid slug of its own

- A name that keeps fewer than two letters or digits, such as emoji, gives a plain word as slug.
Held by: `domain/runner-slug.core.test.ts` › falls back to a plain word for %s, which keeps fewer than two slug characters
