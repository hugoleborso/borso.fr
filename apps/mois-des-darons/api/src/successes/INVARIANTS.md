# Invariants of mois-des-darons, in `api/src/successes`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Success

- One member never holds more valid successes of a task than its limit allows in
  the current period, even when two declarations arrive at the same instant.
Held by: `successes.controller.test.ts` › writes one success and refuses the other
- A refused success does not use up the limit, so its author can declare again.
Held by: `successes.controller.test.ts` › lets the author declare again on the same day, and counts the new one
- The first refusal stands. A second admin does not change its reason.
Held by: `successes.controller.test.ts` › keeps the first reason when a second admin refuses too
- Only the author and the admins read the reason of a refusal.
Held by: `successes.controller.test.ts` › gives the reason to the author and to the admins, and to nobody else

## Proof

- A private proof is read by its author and by the current admins. The right is
  checked at each request, and no answer holds the key of the photo.
Held by: `successes.controller.test.ts` › shows a private proof to its author and to an admin, and to no stranger nor former admin
- A success takes only a proof its author uploaded.
Held by: `successes.controller.test.ts` › refuses the proof of another member, a portrait, and a photo never uploaded
