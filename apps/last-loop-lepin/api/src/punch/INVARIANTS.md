# Invariants of last-loop-lepin, in `api/src/punch`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Catch-up punch

- A catch-up for a loop the runner already holds is refused, even when the
  catch-up and a live punch arrive at once.

Held by: `punch.service.test.ts` › keeps one punch when a catch-up and a live punch land on the same loop at once

## Corral

- Time waiting in the corral never counts in a loop, because a loop is timed
  from its own top and not from the previous punch.

Held by: `punch.core.test.ts` › measures the loop from its own hourly top, not from the previous punch

## Correction

- Correcting a punch records when it was corrected.

Held by: `punch.controller.test.ts` › corrects a punch (sets corrected_at)

- The standings count as amended from the latest correction or void.

Held by: `api/src/ranking/ranking.core.test.ts` › returns the latest instant across corrections and voids, whatever the punch order

- Spectators are still told the standings were amended exactly one minute
  after the latest correction or void.

Held by: `site/src/components/molecules/correction-banner.utils.test.ts` › still shows exactly one minute later

- Spectators stop being told the standings were amended once more than a
  minute has passed.

Held by: `site/src/components/molecules/correction-banner.utils.test.ts` › hides once more than a minute has passed

## Did not finish

- A runner leaves a race at most once.

Held by: `punch.schema.test.ts` › is keyed by edition and runner, so one runner leaves a race once

- A runner leaves for one of two reasons, late or withdrawn.

Held by: `punch.schema.test.ts` › accepts only the two reasons a runner leaves

- A runner may withdraw before closing a first loop.

Held by: `punch.schema.test.ts` › accepts a pre-race abandon at loop zero

- A recorded exit wins over what the punches say.

Held by: `api/src/ranking/ranking.core.test.ts` › treats manual DNFs as DNF regardless of punch count

- The organiser is asked to confirm a runner as out when no punch for the closed
  loop landed by its top, a punch on the top itself counting.

Held by: `api/src/edition/edition.core.test.ts` › counts a punch landing exactly on the closing top

- The organiser is not asked to confirm a runner who is already out.

Held by: `api/src/edition/edition.core.test.ts` › does not flag runners already marked DNF manually

- A voided punch does not count as the closed loop's punch.

Held by: `api/src/edition/edition.core.test.ts` › ignores voided punches when projecting DNFs

- A punch for another loop does not count as the closed loop's punch.

Held by: `api/src/edition/edition.core.test.ts` › does not let a punch for another loop stand in for the one that just closed

## Loop duration

- A loop is timed from its own top, never from the previous punch.

Held by: `punch.core.test.ts` › measures the loop from its own hourly top, not from the previous punch

- A punch that lands before its loop's top has no duration.

Held by: `punch.core.test.ts` › returns null when finishedAt precedes the loop boundary (clock skew)

- The export leaves the cell of a punch that lands before its loop's top empty.

Held by: `api/src/ranking/laps-csv.core.test.ts` › drops a clock-skew degenerate punch (finishedAt before loop top) to an empty cell

## Loop index

- Loops count from one.

Held by: `punch.schema.test.ts` › needs a loop number that counts from one

- A punch at the very start counts for loop 1.

Held by: `punch.core.test.ts` › treats now === startsAt as the start of loop 1

- A runner who ran every loop stays in the race however long after the end
  the standings are read.

Held by: `api/src/ranking/ranking.core.test.ts` › keeps full-distance finishers in-race when standings are recomputed long after endsAt

## Punch

- A punch is refused before the race starts.

Held by: `punch.core.test.ts` › rejects punches before the race starts

- A punch is refused after the race ends.

Held by: `punch.core.test.ts` › rejects punches after the race ends

- A punch at the exact end still counts.

Held by: `punch.core.test.ts` › treats now === endsAt as still in-race (cutoff is strict-after)

- A runner holds one punch per loop, even when two punches for that loop
  arrive at once.

Held by: `punch.service.test.ts` › keeps one punch when a catch-up and a live punch land on the same loop at once

## Self-punch

- Any phone may punch a runner in without signing in, on purpose. Who punches
  is trusted, a limit the race accepts.

Held by: `self-punch.controller.test.ts` › persists a self-punch with source="self" and 201, no admin cookie required

- A self-punch is accepted without a position.

Held by: `self-punch.controller.test.ts` › accepts a POST without geo coordinates (geofence removed)

- A self-punch position is recorded as a distance from the start, never used to
  refuse.

Held by: `punch.service.test.ts` › self-punch: records distance metadata when coordinates are provided (no longer used for rejection)

- A self-punch follows the same timing rules as an organiser's punch.

Held by: `punch.service.test.ts` › self-punch: rejects before the race starts

- A self-punch follows the same one-punch-per-loop rule as an organiser's punch.

Held by: `punch.service.test.ts` › self-punch: conflicts with an existing admin punch on the same loop

## Void

- Voiding a punch keeps it on record, marked as voided.

Held by: `punch.service.test.ts` › void + correct: marks the rows accordingly

- A runner whose punch was voided can be punched again for that loop.

Held by: `punch.service.test.ts` › punches a runner again for a loop whose punch was voided

- A voided punch never counts toward the runner's last loop time, even when it
  is the runner's deepest.

Held by: `punch.core.test.ts` › ignores a voided punch even when it is the deepest one
