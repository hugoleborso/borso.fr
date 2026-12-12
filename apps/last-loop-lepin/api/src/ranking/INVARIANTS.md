# Invariants of last-loop-lepin, in `api/src/ranking`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Runner status

- Once both fields are decided, the winner is a finisher, however many tops
  pass after. A top no one is expected to run marks no one out.
Held by: `ranking.core.test.ts` › makes the winner a finisher once the field is decided, however many tops pass after

- A runner or relay team still in the race when the race reaches its end time is
  a finisher. The status is derived on read and never stored.
Held by: `ranking.core.test.ts` › makes every solo runner and relay team still standing at endsAt a finisher

- A runner still in the race when an organiser finishes the edition early is a
  finisher.
Held by: `ranking.core.test.ts` › makes the runners still standing finishers once an organiser finishes the edition early

- The solo field and the relay field are decided apart, so a solo winner stays in
  the race while relays still run.
Held by: `ranking.core.test.ts` › keeps the solo winner in race while the relay field keeps racing past later tops
