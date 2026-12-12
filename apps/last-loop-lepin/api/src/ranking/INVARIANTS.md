# Invariants of last-loop-lepin, in `api/src/ranking`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Runner status

- Once a field is decided, its winner stays in the race, however many tops pass
  after. A top no one is expected to run marks no one out.
Held by: `ranking.core.test.ts` › keeps the winner in race once the field is decided, however many tops pass after

- The solo field and the relay field are decided apart, so a solo winner stays in
  the race while relays still run.
Held by: `ranking.core.test.ts` › keeps the solo winner in race while the relay field keeps racing past later tops
