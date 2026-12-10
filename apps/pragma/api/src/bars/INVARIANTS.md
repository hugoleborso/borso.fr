# Invariants of pragma, in `api/src/bars`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Bar

- A bar moves through lead, contacted, booked, played and cold, and holds no
  other status.

Held by: `api/src/bars/bars.controller.test.ts` › persists every spec status value

- A bar may have no member in charge of it. Deleting that member leaves the
  bar with nobody in charge and deletes no bar.

Held by: `api/src/bars/bars.controller.test.ts` › carries the owner through create and clears it when that member goes

- A bar nobody has judged has no mood, which is not a fourth mood, and lends
  the band nothing.

Held by: `api/src/bars/bars.controller.test.ts` › defaults a bar nobody qualified to no mood and no support
