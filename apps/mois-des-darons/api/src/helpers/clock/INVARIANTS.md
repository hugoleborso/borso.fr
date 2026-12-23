# Invariants of mois-des-darons, in `api/src/helpers/clock`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Test clock

- Production has no test clock, and a forged cookie changes nothing there.
Held by: `api/src/__test/test-clock.controller.test.ts` › does not exist in production, where a forged cookie changes nothing
- It moves the clock of the browser that asked and of no other.
Held by: `api/src/__test/test-clock.controller.test.ts` › moves the clock of the browser that asks and of no other, then gives the real one back
