# Invariants of last-loop-lepin, in `api/src/punch`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Catch-up punch

- A catch-up for a loop the runner already holds is refused, even when the
  catch-up and a live punch arrive at once.
Held by: `punch.service.test.ts` › keeps one punch when a catch-up and a live punch land on the same loop at once

## Correction

- Correcting a punch records when it was corrected, so the standings can say
  they were amended.
Held by: `punch.controller.test.ts` › corrects a punch (sets corrected_at)

## Did not finish

- A runner leaves a race at most once, even when he is recorded out twice at
  once.
Held by: `punch.service.test.ts` › records a runner out once when he is recorded out twice at once

## Punch

- A runner holds one punch per loop, even when two punches for that loop
  arrive at once.
Held by: `punch.service.test.ts` › keeps one punch when the same runner is punched twice at the same instant

## Void

- Voiding a punch keeps it on record, marked as voided.
Held by: `punch.service.test.ts` › void + correct: marks the rows accordingly
- A runner whose punch was voided can be punched again for that loop.
Held by: `punch.service.test.ts` › punches a runner again for a loop whose punch was voided
