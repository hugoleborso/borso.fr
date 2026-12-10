# Invariants of talos, in `api/src/commitments`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Commitment

- The list shows open commitments only.

Held by: `api/src/commitments/commitments.controller.test.ts` › lists the open stored commitments only

- The owner can delete a commitment, which then leaves every list and count.
  A path that names no commitment answers not found.

Held by: `api/src/commitments/commitments.controller.test.ts` › deletes the commitment with one pwa event, and it leaves the lists and the counts
Held by: `api/src/commitments/commitments.controller.test.ts` › answers 404 for a path that names no commitment, and for one already deleted
